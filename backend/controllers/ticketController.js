import QRCode from "qrcode";
import pool from "../db/db.js";

// Get tickets belonging to the logged-in user
export const getMyTickets = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT t.id, t.code, t.used,
              b.id AS "bookingId",
              e.title AS "eventTitle",
              e.event_date AS "date",
              e.venue,
              tt.name AS "ticketTypeName"
       FROM tickets t
       JOIN bookings b ON b.id = t.booking_id
       JOIN ticket_types tt ON tt.id = t.ticket_type_id
       JOIN events e ON e.id = tt.event_id
       WHERE b.user_id = $1 AND b.status = 'paid'
       ORDER BY e.event_date ASC, t.id ASC`,
      [req.user.id]
    );

    // add a ready-to-show QR image (a data URL) to each ticket
    const tickets = await Promise.all(
      result.rows.map(async (ticket) => ({
        ...ticket,
        qr: await QRCode.toDataURL(ticket.code),
      }))
    );

    res.json(tickets);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};