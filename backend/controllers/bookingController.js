import pool from "../db/db.js";

const HOLD_MINUTES = 10;
const MAX_PER_BOOKING = 10;

// Create a new booking
export const createBooking = async (req, res) => {
  const { ticketTypeId, quantity, phone } = req.body;

  // validation
  if (!Number.isInteger(ticketTypeId) || ticketTypeId < 1) {
    return res.status(400).json({ error: "A valid ticketTypeId is required" });
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_PER_BOOKING) {
    return res.status(400).json({ error: `Quantity must be between 1 and ${MAX_PER_BOOKING}` });
  }
  if (typeof phone !== "string" || !/^254[17]\d{8}$/.test(phone)) {
    return res.status(400).json({ error: "Phone must look like 2547XXXXXXXX" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock this ticket type so other requests wait their turn
    const typeResult = await client.query(
      `SELECT tt.id, tt.price, tt.capacity, e.event_date
       FROM ticket_types tt
       JOIN events e ON e.id = tt.event_id
       WHERE tt.id = $1
       FOR UPDATE OF tt`,
      [ticketTypeId]
    );
    const type = typeResult.rows[0];

    if (!type) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Ticket type not found" });
    }
    if (new Date(type.event_date) <= new Date()) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "This event has already happened" });
    }

    // count seats that are paid, or reserved and not yet expired
    const heldResult = await client.query(
      `SELECT COALESCE(SUM(quantity), 0)::int AS held
       FROM bookings
       WHERE ticket_type_id = $1
         AND (status = 'paid' OR (status = 'pending' AND expires_at > NOW()))`,
      [ticketTypeId]
    );
    const remaining = type.capacity - heldResult.rows[0].held;

    if (quantity > remaining) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        error: remaining > 0 ? `Only ${remaining} ticket(s) left` : "Sold out",
      });
    }

    const total = type.price * quantity;

    const bookingResult = await client.query(
      `INSERT INTO bookings (user_id, ticket_type_id, quantity, total_amount, phone, status, expires_at)
       VALUES ($1, $2, $3, $4, $5, 'pending', NOW() + ($6 || ' minutes')::interval)
       RETURNING id, status, total_amount AS "totalAmount", expires_at AS "expiresAt"`,
      [req.user.id, ticketTypeId, quantity, total, phone, HOLD_MINUTES]
    );

    await client.query("COMMIT");

    const booking = bookingResult.rows[0];
    res.status(201).json({
      bookingId: booking.id,
      status: booking.status,
      totalAmount: booking.totalAmount,
      expiresAt: booking.expiresAt,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ error: "Server error" });
  } finally {
    client.release();
  }
};

// Show booking details only to the user who created it
export const getBooking = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ error: "Invalid booking id" });
    }

    // a pending booking past its time becomes "expired"
    await pool.query(
      `UPDATE bookings SET status = 'expired'
       WHERE id = $1 AND status = 'pending' AND expires_at <= NOW()`,
      [id]
    );

    const result = await pool.query(
      `SELECT id, user_id, status, quantity, total_amount AS "totalAmount",
              expires_at AS "expiresAt"
       FROM bookings WHERE id = $1`,
      [id]
    );
    const booking = result.rows[0];

    if (!booking) return res.status(404).json({ error: "Booking not found" });
    if (booking.user_id !== req.user.id) {
      return res.status(403).json({ error: "This is not your booking" });
    }

    res.json({
      bookingId: booking.id,
      status: booking.status,
      quantity: booking.quantity,
      totalAmount: booking.totalAmount,
      expiresAt: booking.expiresAt,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};