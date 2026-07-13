import db from '../config/database.js';

// POST /api/judges/assign  (admin only)
export const assignJudge = async (req, res) => {
  const { user_id, event_id } = req.body;

  if (!user_id || !event_id) {
    return res.status(400).json({ error: 'user_id and event_id are required' });
  }

  try {
    const user = await db.query('SELECT id, role, name FROM users WHERE id = $1', [user_id]);
    if (user.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (user.rows[0].role !== 'judge') {
      return res.status(400).json({ error: 'User must have the judge role to be assigned' });
    }

    const event = await db.query('SELECT id FROM events WHERE id = $1', [event_id]);
    if (event.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const existing = await db.query(
      'SELECT id FROM judges WHERE user_id = $1 AND event_id = $2',
      [user_id, event_id],
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Judge already assigned to this event' });
    }

    const result = await db.query(
      `INSERT INTO judges (user_id, event_id) VALUES ($1, $2) RETURNING *`,
      [user_id, event_id],
    );

    res.status(201).json({
      message: `${user.rows[0].name} assigned as judge successfully`,
      judge: result.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/judges/events  (judge only)
export const getAssignedEvents = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT e.*, v.name AS venue_name, v.location, u.name AS organizer_name,
              j.id AS judge_id
       FROM judges j
       JOIN events e ON e.id = j.event_id
       LEFT JOIN venues v ON v.id = e.venue_id
       LEFT JOIN users u ON u.id = e.organizer_id
       WHERE j.user_id = $1
       ORDER BY e.start_time ASC`,
      [req.user.id],
    );

    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/judges/score  (judge only)
export const submitScore = async (req, res) => {
  const { registration_id, score, remarks } = req.body;
  const user_id = req.user.id;

  if (!registration_id || score === undefined) {
    return res.status(400).json({ error: 'registration_id and score are required' });
  }

  if (score < 0 || score > 100) {
    return res.status(400).json({ error: 'Score must be between 0 and 100' });
  }

  try {
    const registration = await db.query('SELECT id, event_id FROM registrations WHERE id = $1', [registration_id]);
    if (registration.rows.length === 0) {
      return res.status(404).json({ error: 'Registration not found' });
    }

    const judge = await db.query(
      'SELECT id, event_id FROM judges WHERE user_id = $1 AND event_id = $2',
      [user_id, registration.rows[0].event_id],
    );
    if (judge.rows.length === 0) {
      return res.status(403).json({ error: 'You can only score registrations from your assigned event' });
    }

    const existing = await db.query(
      'SELECT id FROM scores WHERE judge_id = $1 AND registration_id = $2 ORDER BY id ASC LIMIT 1',
      [judge.rows[0].id, registration_id],
    );

    const result = existing.rows.length > 0
      ? await db.query(
          `UPDATE scores
           SET score = $1, remarks = $2, scored_at = CURRENT_TIMESTAMP
           WHERE id = $3
           RETURNING *`,
          [score, remarks || null, existing.rows[0].id],
        )
      : await db.query(
          `INSERT INTO scores (judge_id, registration_id, score, remarks)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
          [judge.rows[0].id, registration_id, score, remarks || null],
        );

    res.status(201).json({ message: 'Score saved successfully', score: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/judges/scores/:eventId
export const getScoresByEvent = async (req, res) => {
  const { eventId } = req.params;
  try {
    if (req.user.role === 'judge') {
      const assigned = await db.query(
        'SELECT id FROM judges WHERE user_id = $1 AND event_id = $2',
        [req.user.id, eventId],
      );
      if (assigned.rows.length === 0) {
        return res.status(403).json({ error: 'You can only view scores for assigned events' });
      }
    }

    if (req.user.role === 'organizer') {
      const owned = await db.query(
        'SELECT id FROM events WHERE id = $1 AND organizer_id = $2',
        [eventId, req.user.id],
      );
      if (owned.rows.length === 0) {
        return res.status(403).json({ error: 'You can only view scores for your own events' });
      }
    }

    const result = await db.query(
      `SELECT
         t.team_name,
         u.name AS participant_name,
         AVG(s.score)::numeric(5,2) AS average_score,
         COUNT(s.id) AS total_judges,
         json_agg(json_build_object(
           'judge', ju.name,
           'score', s.score,
           'remarks', s.remarks
         )) AS individual_scores
       FROM scores s
       JOIN judges j ON j.id = s.judge_id
       JOIN users ju ON ju.id = j.user_id
       JOIN registrations r ON r.id = s.registration_id
       JOIN users u ON u.id = r.user_id
       LEFT JOIN teams t ON t.id = r.team_id
       WHERE r.event_id = $1
       GROUP BY t.team_name, u.name
       ORDER BY average_score DESC`,
      [eventId],
    );

    res.json({
      event_id: parseInt(eventId),
      total_entries: result.rows.length,
      results: result.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
