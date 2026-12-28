import pool from "../db/db.js";

// Check in a guest or ticket at the event
export const checkIn = async (req, res) => {
  try {
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    if (!code || code.length > 64) {
      return res.status(400).json({ error: "A ticket code is required" });
    }

   // Check and mark in one query: only update an unused ticket for this organiser's event
    const updated = await pool.query(
      `UPDATE tickets t
       SET used = TRUE, used_at = NOW()
       FROM bookings b, ticket_types tt, events e, users u
       WHERE t.code = $1
         AND b.id = t.booking_id
         AND tt.id = t.ticket_type_id
         AND e.id = tt.event_id
         AND u.id = b.user_id
         AND e.organiser_id = $2
         AND t.used = FALSE
         AND b.status = 'paid'
       RETURNING t.id, t.used_at AS "checkedInAt",
                 u.name AS "attendeeName",
                 tt.name AS "ticketType",
                 e.title AS "eventTitle"`,
      [code, req.user.id]
    );

    if (updated.rows.length > 0) {
      return res.json({ valid: true, ...updated.rows[0] });
    }

    // If no ticket was updated, inspect the reason why
    const lookup = await pool.query(
      `SELECT t.used, t.used_at, e.organiser_id
       FROM tickets t
       JOIN ticket_types tt ON tt.id = t.ticket_type_id
       JOIN events e ON e.id = tt.event_id
       WHERE t.code = $1`,
      [code]
    );
    const ticket = lookup.rows[0];

    if (!ticket) {
      return res.status(404).json({ valid: false, error: "Ticket not found" });
    }
    if (ticket.organiser_id !== req.user.id) {
      return res.status(403).json({ valid: false, error: "This ticket is not for one of your events" });
    }
    if (ticket.used) {
      return res.status(409).json({
        valid: false,
        error: "Ticket already used",
        usedAt: ticket.used_at,
      });
    }

    res.status(409).json({ valid: false, error: "Ticket cannot be used" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};