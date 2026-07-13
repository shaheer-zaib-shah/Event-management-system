import db from '../config/database.js';

// GET /api/reports/participants/:eventId
export const getParticipantReport = async (req, res) => {
  const { eventId } = req.params;
  try {
    if (req.user.role === 'judge') {
      const assigned = await db.query(
        'SELECT id FROM judges WHERE user_id = $1 AND event_id = $2',
        [req.user.id, eventId],
      );
      if (assigned.rows.length === 0) {
        return res.status(403).json({ error: 'You can only view assigned event participants' });
      }
    }

    if (req.user.role === 'organizer') {
      const owned = await db.query(
        'SELECT id FROM events WHERE id = $1 AND organizer_id = $2',
        [eventId, req.user.id],
      );
      if (owned.rows.length === 0) {
        return res.status(403).json({ error: 'You can only view your own event participants' });
      }
    }

    const event = await db.query(
      `SELECT e.title, e.start_time, e.end_time,
              v.name AS venue_name, u.name AS organizer_name
       FROM events e
       LEFT JOIN venues v ON v.id = e.venue_id
       LEFT JOIN users  u ON u.id = e.organizer_id
       WHERE e.id = $1`,
      [eventId],
    );
    if (event.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const participants = await db.query(
      `SELECT
         u.name, u.email,
         t.team_name,
         r.registered_at,
         CASE WHEN p.id IS NOT NULL THEN 'paid' ELSE 'unpaid' END AS payment_status
       FROM registrations r
       JOIN users u ON u.id = r.user_id
       LEFT JOIN teams    t ON t.id = r.team_id
       LEFT JOIN payments p ON p.registration_id = r.id
       WHERE r.event_id = $1
       ORDER BY r.registered_at ASC`,
      [eventId],
    );

    const paid = participants.rows.filter(
      (p) => p.payment_status === 'paid',
    ).length;
    const unpaid = participants.rows.filter(
      (p) => p.payment_status === 'unpaid',
    ).length;

    res.json({
      event: event.rows[0],
      summary: {
        total_registered: participants.rows.length,
        paid,
        unpaid,
      },
      participants: participants.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/reports/revenue/:eventId
export const getRevenueReport = async (req, res) => {
  const { eventId } = req.params;
  try {
    const event = await db.query(
      'SELECT title, registration_fee FROM events WHERE id = $1',
      [eventId],
    );
    if (event.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const revenue = await db.query(
      `SELECT
         COUNT(p.id)                        AS total_payments,
         COALESCE(SUM(p.amount::numeric), 0)         AS total_revenue,
         COALESCE(AVG(p.amount::numeric), 0)         AS average_payment,
         MAX(p.paid_at)                     AS last_payment_at
       FROM payments p
       JOIN registrations r ON r.id = p.registration_id
       WHERE r.event_id = $1 AND p.status = 'completed'`,
      [eventId],
    );

    const breakdown = await db.query(
      `SELECT
         u.name AS participant_name,
         t.team_name,
         p.amount,
         p.transaction_ref,
         p.status,
         p.paid_at
       FROM payments p
       JOIN registrations r ON r.id = p.registration_id
       JOIN users u ON u.id = r.user_id
       LEFT JOIN teams t ON t.id = r.team_id
       WHERE r.event_id = $1
       ORDER BY p.paid_at ASC`,
      [eventId],
    );

    res.json({
      event_title: event.rows[0].title,
      registration_fee: event.rows[0].registration_fee,
      summary: revenue.rows[0],
      breakdown: breakdown.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/reports/results/:eventId  (public)
export const getResultsReport = async (req, res) => {
  const { eventId } = req.params;
  try {
    const event = await db.query('SELECT title FROM events WHERE id = $1', [
      eventId,
    ]);
    if (event.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const results = await db.query(
      `SELECT
         ROW_NUMBER() OVER (ORDER BY AVG(s.score) DESC) AS rank,
         t.team_name,
         u.name AS participant_name,
         AVG(s.score)::numeric(5,2)  AS average_score,
         MAX(s.score)                AS highest_score,
         MIN(s.score)                AS lowest_score,
         COUNT(s.id)                 AS judged_by
       FROM scores s
       JOIN registrations r ON r.id = s.registration_id
       JOIN users u ON u.id = r.user_id
       LEFT JOIN teams t ON t.id = r.team_id
       WHERE r.event_id = $1
       GROUP BY t.team_name, u.name
       ORDER BY average_score DESC`,
      [eventId],
    );

    if (results.rows.length === 0) {
      return res.status(404).json({
        error: 'No results yet — scores have not been submitted',
      });
    }

    res.json({
      event_title: event.rows[0].title,
      total_entries: results.rows.length,
      winner: results.rows[0],
      leaderboard: results.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
