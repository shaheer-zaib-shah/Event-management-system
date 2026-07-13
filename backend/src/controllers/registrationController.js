import db from '../config/database.js';

// GET /api/registrations/event/:eventId
export const getRegistrationsByEvent = async (req, res) => {
  const { eventId } = req.params;
  try {
    if (req.user.role === 'judge') {
      const assigned = await db.query(
        'SELECT id FROM judges WHERE user_id = $1 AND event_id = $2',
        [req.user.id, eventId],
      );
      if (assigned.rows.length === 0) {
        return res.status(403).json({ error: 'You can only view registrations for assigned events' });
      }
    }

    if (req.user.role === 'organizer') {
      const owned = await db.query(
        'SELECT id FROM events WHERE id = $1 AND organizer_id = $2',
        [eventId, req.user.id],
      );
      if (owned.rows.length === 0) {
        return res.status(403).json({ error: 'You can only view registrations for your own events' });
      }
    }

    const result = await db.query(
      `SELECT r.id, r.registered_at,
              u.name AS participant_name, u.email,
              t.team_name
       FROM registrations r
       JOIN users u ON u.id = r.user_id
       LEFT JOIN teams t ON t.id = r.team_id
       WHERE r.event_id = $1
       ORDER BY r.registered_at ASC`,
      [eventId],
    );
    res.json({
      event_id: parseInt(eventId),
      total: result.rows.length,
      registrations: result.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/registrations  (participant only)
export const createRegistration = async (req, res) => {
  const { event_id, team_name } = req.body;
  const user_id = req.user.id;

  if (!event_id || !team_name) {
    return res.status(400).json({
      error: 'event_id and team_name are required',
    });
  }

  try {
    // Check event exists
    const event = await db.query('SELECT id, status FROM events WHERE id = $1', [
      event_id,
    ]);
    if (event.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }
    if (['cancelled', 'completed'].includes(String(event.rows[0].status || '').toLowerCase())) {
      return res.status(400).json({ error: 'Registration is closed for this event' });
    }

    // Check participant not already registered
    const existing = await db.query(
      'SELECT id FROM registrations WHERE user_id = $1 AND event_id = $2',
      [user_id, event_id],
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({
        error: 'You are already registered for this event',
      });
    }

    // Create team first
    const team = await db.query(
      `INSERT INTO teams (team_name, event_id, leader_id)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [team_name, event_id, user_id],
    );

    // Create registration linked to team
    const registration = await db.query(
      `INSERT INTO registrations (user_id, event_id, team_id)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [user_id, event_id, team.rows[0].id],
    );

    res.status(201).json({
      message: 'Registration successful',
      registration: registration.rows[0],
      team: team.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/registrations/:id
export const deleteRegistration = async (req, res) => {
  const { id } = req.params;
  const user_id = req.user.id;
  const role = req.user.role;

  try {
    // Check registration exists
    const existing = await db.query(
      'SELECT * FROM registrations WHERE id = $1',
      [id]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Registration not found' });
    }

    // Participant can only delete their own registration
    if (role === 'participant' && existing.rows[0].user_id !== user_id) {
      return res.status(403).json({
        error: 'You can only cancel your own registration'
      });
    }

    const team_id = existing.rows[0].team_id;

    // Delete registration FIRST (removes the FK reference)
    await db.query('DELETE FROM registrations WHERE id = $1', [id]);

    // Then delete the team safely
    if (team_id) {
      await db.query('DELETE FROM teams WHERE id = $1', [team_id]);
    }

    res.json({ message: 'Registration cancelled successfully' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(400).json({
        error: 'Cannot delete — related records exist'
      });
    }
    res.status(500).json({ error: err.message });
  }
};

// GET /api/registrations/my  (participant only)
export const getMyRegistrations = async (req, res) => {
  const user_id = req.user.id;
  try {
    const result = await db.query(
      `SELECT
         r.id              AS registration_id,
         r.registered_at,
         t.team_name,
         e.id              AS event_id,
         e.title,
         e.description,
         e.start_time,
         e.end_time,
         e.registration_fee,
         e.status          AS event_status,
         v.name            AS venue_name,
         v.location,
         CASE
           WHEN p.status = 'refunded' THEN 'refunded'
           WHEN p.id IS NOT NULL THEN 'paid'
           ELSE 'unpaid'
         END AS payment_status,
         p.transaction_ref,
         p.amount          AS amount_paid
       FROM registrations r
       JOIN events e       ON e.id = r.event_id
       LEFT JOIN venues v  ON v.id = e.venue_id
       LEFT JOIN teams  t  ON t.id = r.team_id
       LEFT JOIN payments p ON p.registration_id = r.id
       WHERE r.user_id = $1
       ORDER BY r.registered_at DESC`,
      [user_id]
    );
    res.json({
      total: result.rows.length,
      registrations: result.rows
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
