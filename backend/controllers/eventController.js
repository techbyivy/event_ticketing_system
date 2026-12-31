import pool from "../db/db.js";

// Count tickets that are paid or currently reserved
const HELD_SQL = `
  SELECT ticket_type_id, SUM(quantity) AS qty
  FROM bookings
  WHERE status = 'paid' OR (status = 'pending' AND expires_at > NOW())
  GROUP BY ticket_type_id
`;

const validId = (id) => Number.isInteger(Number(id)) && Number(id) > 0;

//Make sure event fields and ticket types are valid,
const validateEvent = ({ title, date, venue, ticketTypes }, requireTickets) => {
  if (!title || !venue || !date) return "Title, date and venue are required";
  const when = new Date(date);
  if (isNaN(when)) return "Invalid date";
  if (when <= new Date()) return "Event date must be in the future";

  if (requireTickets) {
    if (!Array.isArray(ticketTypes) || ticketTypes.length === 0) {
      return "At least one ticket type is required";
    }
    for (const t of ticketTypes) {
      if (!t.name || typeof t.name !== "string") return "Each ticket type needs a name";
      if (!Number.isInteger(t.price) || t.price < 0) return "Price must be a whole number, 0 or more";
      if (!Number.isInteger(t.capacity) || t.capacity < 1) return "Capacity must be a whole number, 1 or more";
    }
  }
  return null;
};

//find Load events filtered by search word, venue, or date
export const getEvents = async (req, res) => {
  try {
    const { search, venue, date } = req.query;
    if (date && isNaN(Date.parse(date))) {
      return res.status(400).json({ error: "Invalid date" });
    }

    const result = await pool.query(
      `WITH held AS (${HELD_SQL})
       SELECT e.id, e.title, e.event_date AS "date", e.venue,
              MIN(tt.price) AS "minPrice",
              MIN(tt.id) AS "ticketTypeId",
              SUM(tt.capacity - COALESCE(h.qty, 0))::int AS remaining
       FROM events e
       JOIN ticket_types tt ON tt.event_id = e.id
       LEFT JOIN held h ON h.ticket_type_id = tt.id
       WHERE e.event_date >= NOW()
         AND ($1::text IS NULL OR e.title ILIKE '%' || $1 || '%'
                               OR e.description ILIKE '%' || $1 || '%')
         AND ($2::text IS NULL OR e.venue ILIKE '%' || $2 || '%')
         AND ($3::date IS NULL OR e.event_date::date = $3::date)
       GROUP BY e.id
       ORDER BY e.event_date ASC`,
      [search || null, venue || null, date || null]
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

// Get events created by the logged-in user
export const getMyEvents = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, title, event_date AS "date", venue
       FROM events WHERE organiser_id = $1
       ORDER BY event_date DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

// Get a single event by its ID
export const getEventById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!validId(id)) return res.status(400).json({ error: "Invalid event id" });

    const eventResult = await pool.query(
      `SELECT id, organiser_id AS "organiserId", title, description,
              event_date AS "date", venue
       FROM events WHERE id = $1`,
      [id]
    );
    if (eventResult.rows.length === 0) {
      return res.status(404).json({ error: "Event not found" });
    }

    const typesResult = await pool.query(
      `WITH held AS (${HELD_SQL})
       SELECT tt.id, tt.name, tt.price, tt.capacity,
              (tt.capacity - COALESCE(h.qty, 0))::int AS remaining
       FROM ticket_types tt
       LEFT JOIN held h ON h.ticket_type_id = tt.id
       WHERE tt.event_id = $1
       ORDER BY tt.id`,
      [id]
    );

    res.json({ ...eventResult.rows[0], ticketTypes: typesResult.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

// Create a new event
export const createEvent = async (req, res) => {
  const problem = validateEvent(req.body, true);
  if (problem) return res.status(400).json({ error: problem });

  const { title, description, date, venue, ticketTypes } = req.body;
  const client = await pool.connect(); // one connection for the whole transaction

  try {
    await client.query("BEGIN");

    const eventResult = await client.query(
      `INSERT INTO events (organiser_id, title, description, event_date, venue)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, title, description, event_date AS "date", venue`,
      [req.user.id, title.trim(), description || null, date, venue.trim()]
    );
    const event = eventResult.rows[0];

    const createdTypes = [];
    for (const t of ticketTypes) {
      const typeResult = await client.query(
        `INSERT INTO ticket_types (event_id, name, price, capacity)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, price, capacity`,
        [event.id, t.name.trim(), t.price, t.capacity]
      );
      createdTypes.push(typeResult.rows[0]);
    }

    await client.query("COMMIT");
    res.status(201).json({ ...event, ticketTypes: createdTypes });
  } catch (error) {
    await client.query("ROLLBACK"); // undo everything if anything failed
    console.error(error);
    res.status(500).json({ error: "Server error" });
  } finally {
    client.release(); // always give the connection back to the pool
  }
};

// Edit an event (only the owner can do this)
export const updateEvent = async (req, res) => {
  try {
    const { id } = req.params;
    if (!validId(id)) return res.status(400).json({ error: "Invalid event id" });

    const found = await pool.query("SELECT * FROM events WHERE id = $1", [id]);
    const event = found.rows[0];
    if (!event) return res.status(404).json({ error: "Event not found" });
    if (event.organiser_id !== req.user.id) {
      return res.status(403).json({ error: "You can only edit your own events" });
    }

// Keep the old value if a new one wasn't sent
    const merged = {
      title: req.body.title ?? event.title,
      description: req.body.description ?? event.description,
      date: req.body.date ?? event.event_date,
      venue: req.body.venue ?? event.venue,
    };
    const problem = validateEvent(merged, false);
    if (problem) return res.status(400).json({ error: problem });

    const result = await pool.query(
      `UPDATE events
       SET title = $1, description = $2, event_date = $3, venue = $4
       WHERE id = $5
       RETURNING id, title, description, event_date AS "date", venue`,
      [merged.title, merged.description, merged.date, merged.venue, id]
    );
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

// Delete an event (only the owner can do this)
export const deleteEvent = async (req, res) => {
  try {
    const { id } = req.params;
    if (!validId(id)) return res.status(400).json({ error: "Invalid event id" });

    const found = await pool.query("SELECT organiser_id FROM events WHERE id = $1", [id]);
    const event = found.rows[0];
    if (!event) return res.status(404).json({ error: "Event not found" });
    if (event.organiser_id !== req.user.id) {
      return res.status(403).json({ error: "You can only delete your own events" });
    }

// Make sure paid tickets are not removed
    const paid = await pool.query(
      `SELECT 1 FROM bookings b
       JOIN ticket_types tt ON tt.id = b.ticket_type_id
       WHERE tt.event_id = $1 AND b.status = 'paid' LIMIT 1`,
      [id]
    );
    if (paid.rows.length > 0) {
      return res.status(409).json({ error: "Cannot delete an event that has paid bookings" });
    }

    await pool.query("DELETE FROM events WHERE id = $1", [id]);
    res.json({ message: "Event deleted" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};