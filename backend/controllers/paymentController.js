import crypto from "crypto";
import pool from "../db/db.js";
import { stkPush } from "../services/paymentService.js";

// Start an M-Pesa payment for a booking
export const initiatePayment = async (req, res) => {
  try {
    const bookingId = Number(req.body?.bookingId);
    if (!Number.isInteger(bookingId) || bookingId < 1) {
      return res.status(400).json({ error: "A valid bookingId is required" });
    }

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
    if (new Date(booking.expires_at) <= new Date()) {
      return res.status(409).json({ error: "Booking has expired. Please book again." });
    }

    // don't send two prompts for the same booking
    const inProgress = await pool.query(
      `SELECT 1 FROM payments
       WHERE booking_id = $1 AND status = 'pending'
         AND created_at > NOW() - INTERVAL '2 minutes'`,
      [bookingId]
    );
    if (inProgress.rows.length > 0) {
      return res.status(409).json({ error: "A payment is already in progress. Check your phone." });
    }

  // Send the request to Safaricom (axios throws an error if it fails)
    let data;
    try {
      data = await stkPush({
        phone: booking.phone,
        amount: booking.total_amount,
        bookingId,
      });
    } catch (error) {
      console.error("Daraja error:", error.response?.data || error.message);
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
  }
};

// Receive M-Pesa payment updates from Safaricom
export const mpesaCallback = async (req, res) => {
  // tell Safaricom we got it, straight away
  res.json({ ResultCode: 0, ResultDesc: "Accepted" });

  const stk = req.body?.Body?.stkCallback;
  if (!stk) return;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // lock this payment row so two callbacks can't process it at once
    const found = await client.query(
      "SELECT * FROM payments WHERE checkout_request_id = $1 FOR UPDATE",
      [stk.CheckoutRequestID]
    );
    const payment = found.rows[0];

    // unknown, or already handled: do nothing (this prevents double tickets)
    if (!payment || payment.status !== "pending") {
      await client.query("ROLLBACK");
      return;
    }

    if (stk.ResultCode === 0) {
      const items = stk.CallbackMetadata?.Item || [];
      const receipt = items.find((i) => i.Name === "MpesaReceiptNumber")?.Value;

      await client.query(
        `UPDATE payments SET status = 'success', mpesa_receipt = $1, result_desc = $2
         WHERE id = $3`,
        [receipt, stk.ResultDesc, payment.id]
      );

      const booking = await client.query(
        `UPDATE bookings SET status = 'paid'
         WHERE id = $1 AND status <> 'paid'
         RETURNING id, ticket_type_id, quantity`,
        [payment.booking_id]
      );

      if (booking.rows.length > 0) {
        const { id, ticket_type_id, quantity } = booking.rows[0];
        for (let i = 0; i < quantity; i++) {
          await client.query(
            `INSERT INTO tickets (booking_id, ticket_type_id, code)
             VALUES ($1, $2, $3)`,
            [id, ticket_type_id, crypto.randomUUID()]
          );
        }
      }
    } else {
      // cancelled, wrong PIN, no money, timeout...
      await client.query(
        "UPDATE payments SET status = 'failed', result_desc = $1 WHERE id = $2",
        [stk.ResultDesc, payment.id]
      );
      await client.query(
        "UPDATE bookings SET status = 'failed' WHERE id = $1 AND status = 'pending'",
        [payment.booking_id]
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Callback processing failed:", error);
  } finally {
    client.release();
  }
};