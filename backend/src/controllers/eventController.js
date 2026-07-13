import db from '../config/database.js';

// GET /api/events
export const getEvents = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT e.*, v.name AS venue_name, v.location,
              u.name AS organizer_name
       FROM events e
       LEFT JOIN venues v ON v.id = e.venue_id
       LEFT JOIN users  u ON u.id = e.organizer_id
       ORDER BY e.start_time ASC`,
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/events/:id
export const getEventById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await db.query(
      `SELECT e.*, v.name AS venue_name, v.location, v.capacity,
              u.name AS organizer_name
       FROM events e
       LEFT JOIN venues v ON v.id = e.venue_id
       LEFT JOIN users  u ON u.id = e.organizer_id
       WHERE e.id = $1`,
      [id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/events  (organizer only)
export const createEvent = async (req, res) => {
  const { title, description, start_time, end_time, registration_fee, status, venue_id } = req.body;

  if (!title || !start_time || !end_time) {
    return res.status(400).json({ error: 'title, start_time and end_time are required' });
  }

  try {
    const result = await db.query(
      `INSERT INTO events
         (title, description, start_time, end_time,
          registration_fee, status, venue_id, organizer_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        title,
        description || null,
        start_time,
        end_time,
        registration_fee || 0,
        status || 'upcoming',
        venue_id || null,
        req.user.id,
      ],
    );
    res.status(201).json({ message: 'Event created successfully', event: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/events/:id  (organizer only)
export const updateEvent = async (req, res) => {
  const { id } = req.params;
  const { title, description, start_time, end_time, registration_fee, status, venue_id } = req.body;
  try {
    const event = await db.query('SELECT id, organizer_id FROM events WHERE id = $1', [id]);
    if (event.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    if (req.user.role === 'organizer' && event.rows[0].organizer_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only update your own events' });
    }

    const result = await db.query(
      `UPDATE events SET
         title            = COALESCE($1, title),
         description      = COALESCE($2, description),
         start_time       = COALESCE($3, start_time),
         end_time         = COALESCE($4, end_time),
         registration_fee = COALESCE($5, registration_fee),
         status           = COALESCE($6, status),
         venue_id         = COALESCE($7, venue_id)
       WHERE id = $8
       RETURNING *`,
      [title, description, start_time, end_time, registration_fee, status, venue_id, id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json({ message: 'Event updated successfully', event: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/events/:id  (admin only)
export const deleteEvent = async (req, res) => {
  const { id } = req.params;
  const client = await db.connect();

  try {
    await client.query('BEGIN');

    const event = await client.query('SELECT id, organizer_id, status FROM events WHERE id = $1 FOR UPDATE', [id]);
    if (event.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Event not found' });
    }

    if (req.user.role === 'organizer' && event.rows[0].organizer_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'You can only cancel your own events' });
    }

    const payments = await client.query(
      `UPDATE payments p
       SET status = 'refunded'
       FROM registrations r
       WHERE p.registration_id = r.id
         AND r.event_id = $1
         AND p.status = 'completed'
       RETURNING p.id`,
      [id],
    );

    const result = await client.query(
      `UPDATE events
       SET status = 'cancelled'
       WHERE id = $1
       RETURNING *`,
      [id],
    );

    await client.query('COMMIT');

    res.json({
      message: 'Event cancelled successfully',
      event: result.rows[0],
      refunded_payments: payments.rows.length,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
};
