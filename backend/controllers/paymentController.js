import crypto from "crypto";
import pool from "../db/db.js";
import { stkPush, stkQuery } from "../services/paymentService.js";
import { sendTicketEmail } from "../services/emailService.js";

// bookings with a payment request being sent right now (stops double clicks)
const starting = new Set();

export const initiatePayment = async (req, res) => {
  const bookingId = Number(req.body?.bookingId);
  if (!Number.isInteger(bookingId) || bookingId < 1) {
    return res.status(400).json({ error: "A valid bookingId is required" });
  }
  if (starting.has(bookingId)) {
    return res.status(409).json({ error: "A payment is already in progress. Check your phone." });
  }
  starting.add(bookingId);

  try {
    const result = await pool.query(
      `SELECT id, user_id, status, total_amount, phone, expires_at
       FROM bookings WHERE id = $1`,
      [bookingId]
    );
    const booking = result.rows[0];

    if (!booking) return res.status(404).json({ error: "Booking not found" });
    if (booking.user_id !== req.user.id) {
      return res.status(403).json({ error: "This is not your booking" });
    }
    if (booking.status !== "pending") {
      return res.status(409).json({ error: `Booking is already ${booking.status}` });
    }

    const inProgress = await pool.query(
      `SELECT 1 FROM payments
       WHERE booking_id = $1 AND status = 'pending'
         AND created_at > NOW() - INTERVAL '2 minutes'`,
      [bookingId]
    );
    if (inProgress.rows.length > 0) {
      return res.status(409).json({ error: "A payment is already in progress. Check your phone." });
    }

    // keep the seats held while the person enters their PIN
    const hold = await pool.query(
      `UPDATE bookings
       SET expires_at = GREATEST(expires_at, NOW() + INTERVAL '3 minutes')
       WHERE id = $1 AND status = 'pending' AND expires_at > NOW()`,
      [bookingId]
    );
    if (hold.rowCount === 0) {
      return res.status(409).json({ error: "Booking has expired. Please book again." });
    }

    let data;
    try {
      data = await stkPush({
        phone: phone || booking.phone,
        amount: booking.total_amount,
        bookingId,
      });
    } catch (error) {
      console.error("Daraja FULL:", JSON.stringify(error.response?.data));
      return res.status(502).json({ error: "M-Pesa could not start the payment. Try again." });
    }

    if (data.ResponseCode !== "0") {
      console.error("STK push rejected:", data);
      return res.status(502).json({ error: "M-Pesa could not start the payment. Try again." });
    }

    await pool.query(
      `INSERT INTO payments (booking_id, checkout_request_id, amount, status)
       VALUES ($1, $2, $3, 'pending')`,
      [bookingId, data.CheckoutRequestID, booking.total_amount]
    );

    res.json({ message: "Check your phone and enter your M-Pesa PIN", bookingId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  } finally {
    starting.delete(bookingId);
  }
};

const emailTickets = async ({ bookingId, codes }) => {
  const result = await pool.query(
    `SELECT u.name, u.email, e.title, e.event_date, e.venue, tt.name AS ticket_type
     FROM bookings b
     JOIN users u ON u.id = b.user_id
     JOIN ticket_types tt ON tt.id = b.ticket_type_id
     JOIN events e ON e.id = tt.event_id
     WHERE b.id = $1`,
    [bookingId]
  );
  const row = result.rows[0];
  if (!row) return;

  await sendTicketEmail({
    to: row.email,
    name: row.name,
    eventTitle: row.title,
    date: row.event_date,
    venue: row.venue,
    ticketTypeName: row.ticket_type,
    codes,
  });
};

// save the outcome of a payment (used by the callback and the recovery check)
const settlePayment = async ({ checkoutRequestId, resultCode, resultDesc, receipt, paid }) => {
  let client;
  let issued = null;
  try {
    client = await pool.connect();
    await client.query("BEGIN");

    const found = await client.query(
      "SELECT * FROM payments WHERE checkout_request_id = $1 FOR UPDATE",
      [checkoutRequestId]
    );
    const payment = found.rows[0];

    // late callback after recovery: fill in the missing receipt
    if (payment?.status === "success" && !payment.mpesa_receipt && receipt) {
      await client.query("UPDATE payments SET mpesa_receipt = $1 WHERE id = $2", [
        receipt,
        payment.id,
      ]);
      await client.query("COMMIT");
      return;
    }

    if (!payment || payment.status !== "pending") {
      await client.query("ROLLBACK");
      return;
    }

    if (resultCode === 0) {
      // the query has no amount, so only check it when we get one
      if (paid !== undefined && !(Number(paid) >= Number(payment.amount))) {
        console.error("Amount mismatch:", { paid, expected: payment.amount, receipt });
        await client.query("ROLLBACK");
        return;
      }

      await client.query(
        `UPDATE payments SET status = 'success', mpesa_receipt = $1, result_desc = $2
         WHERE id = $3`,
        [receipt ?? null, resultDesc, payment.id]
      );

      const booking = await client.query(
        `UPDATE bookings SET status = 'paid'
         WHERE id = $1 AND status = 'pending' AND expires_at > NOW()
         RETURNING id, ticket_type_id, quantity`,
        [payment.booking_id]
      );

      if (booking.rows.length === 0) {
        console.error("Paid but no ticket issued, needs refund/review:", checkoutRequestId, payment.booking_id);
      } else {
        const { id, ticket_type_id, quantity } = booking.rows[0];
        const codes = [];
        for (let i = 0; i < quantity; i++) {
          const code = crypto.randomUUID();
          await client.query(
            `INSERT INTO tickets (booking_id, ticket_type_id, code)
             VALUES ($1, $2, $3)`,
            [id, ticket_type_id, code]
          );
          codes.push(code);
        }
        issued = { bookingId: id, codes };
      }
    } else {
      await client.query(
        "UPDATE payments SET status = 'failed', result_desc = $1 WHERE id = $2",
        [resultDesc, payment.id]
      );
      await client.query(
        "UPDATE bookings SET status = 'failed' WHERE id = $1 AND status = 'pending'",
        [payment.booking_id]
      );
    }

    await client.query("COMMIT");

    if (issued) {
      emailTickets(issued).catch((err) =>
        console.error("Ticket email failed:", err.response?.data || err.message)
      );
    }
  } catch (error) {
    await client?.query("ROLLBACK").catch(() => {});
    console.error("Payment processing failed:", error);
  } finally {
    client?.release();
  }
};

export const mpesaCallback = async (req, res) => {
  res.json({ ResultCode: 0, ResultDesc: "Accepted" });

  const stk = req.body?.Body?.stkCallback;
  if (!stk) return;

  const items = stk.CallbackMetadata?.Item || [];
  const value = (name) => items.find((i) => i.Name === name)?.Value;

  await settlePayment({
    checkoutRequestId: stk.CheckoutRequestID,
    resultCode: Number(stk.ResultCode),
    resultDesc: stk.ResultDesc,
    receipt: value("MpesaReceiptNumber"),
    paid: value("Amount") ?? 0,
  });
};

// check on payments whose callback hasn't arrived
export const recoverPayments = async () => {
  try {
    const { rows } = await pool.query(
      `SELECT checkout_request_id FROM payments
       WHERE status = 'pending'
         AND created_at < NOW() - INTERVAL '1 minute'
         AND created_at > NOW() - INTERVAL '1 hour'
       ORDER BY created_at DESC
       LIMIT 5`
    );

    for (const { checkout_request_id } of rows) {
      try {
        const data = await stkQuery(checkout_request_id);
        const code = Number(data.ResultCode);
        // act only on clear results
        if ([0, 1, 1032, 1037, 2001].includes(code)) {
          await settlePayment({
            checkoutRequestId: checkout_request_id,
            resultCode: code,
            resultDesc: data.ResultDesc,
          });
        }
      } catch (error) {
        // Daraja also errors while a payment is still processing; retry next time
        console.error("STK query failed:", error.response?.data || error.message);
      }
    }
  } catch (error) {
    console.error("Payment recovery failed:", error);
  }
};