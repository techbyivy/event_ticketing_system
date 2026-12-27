import pool from "../db/db.js";

// Get dashboard stats for an event (owner only)
export const getDashboard = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ error: "Invalid event id" });
    }

    // does the event exist, and is it this organiser's?
    const eventResult = await pool.query(
      "SELECT id, title, organiser_id FROM events WHERE id = $1",
      [id]
    );
    const event = eventResult.rows[0];

    if (!event) return res.status(404).json({ error: "Event not found" });
    if (event.organiser_id !== req.user.id) {
      return res.status(403).json({ error: "You can only view the dashboard of your own events" });
    }

  // Return one row per ticket type, summing bookings 
  // and tickets separately so joins don't double-count
    const typesResult = await pool.query(
      `SELECT tt.id, tt.name, tt.price, tt.capacity,
              COALESCE(b.sold, 0)::int      AS sold,
              COALESCE(b.reserved, 0)::int  AS reserved,
              COALESCE(b.revenue, 0)::int   AS revenue,
              COALESCE(t.checked_in, 0)::int AS "checkedIn"
       FROM ticket_types tt
       LEFT JOIN (
         SELECT ticket_type_id,
                SUM(quantity) FILTER (WHERE status = 'paid') AS sold,
                SUM(quantity) FILTER (WHERE status = 'pending' AND expires_at > NOW()) AS reserved,
                SUM(total_amount) FILTER (WHERE status = 'paid') AS revenue
         FROM bookings
         GROUP BY ticket_type_id
       ) b ON b.ticket_type_id = tt.id
       LEFT JOIN (
         SELECT ticket_type_id, COUNT(*) FILTER (WHERE used) AS checked_in
         FROM tickets
         GROUP BY ticket_type_id
       ) t ON t.ticket_type_id = tt.id
       WHERE tt.event_id = $1
       ORDER BY tt.id`,
      [id]
    );

    const ticketTypes = typesResult.rows.map((row) => ({
      id: row.id,
      name: row.name,
      price: row.price,
      capacity: row.capacity,
      sold: row.sold,
      remaining: row.capacity - row.sold - row.reserved,
      revenue: row.revenue,
      checkedIn: row.checkedIn,
    }));

    const totals = ticketTypes.reduce(
      (sum, t) => ({
        ticketsSold: sum.ticketsSold + t.sold,
        remaining: sum.remaining + t.remaining,
        revenue: sum.revenue + t.revenue,
        checkedIn: sum.checkedIn + t.checkedIn,
      }),
      { ticketsSold: 0, remaining: 0, revenue: 0, checkedIn: 0 }
    );

    res.json({
      eventId: event.id,
      title: event.title,
      ...totals,
      ticketTypes,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};