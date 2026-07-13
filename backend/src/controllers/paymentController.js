import db from '../config/database.js';

// GET /api/payments/:registrationId
export const getPaymentByRegistration = async (req, res) => {
  const { registrationId } = req.params;
  try {
    const result = await db.query(
      `SELECT p.*, r.event_id, r.user_id, u.name AS participant_name
       FROM payments p
       JOIN registrations r ON r.id = p.registration_id
       JOIN users u ON u.id = r.user_id
       WHERE p.registration_id = $1`,
      [registrationId],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No payment found for this registration' });
    }
    if (req.user.role === 'participant' && result.rows[0].user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only view your own payments' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/payments  (participant only)
export const createPayment = async (req, res) => {
  const { registration_id, amount, transaction_ref } = req.body;
  const user_id = req.user.id;

  if (!registration_id || !amount || !transaction_ref) {
    return res.status(400).json({ error: 'registration_id, amount and transaction_ref are required' });
  }

  try {
    const registration = await db.query(
      `SELECT r.*, e.status AS event_status
       FROM registrations r
       JOIN events e ON e.id = r.event_id
       WHERE r.id = $1`,
      [registration_id],
    );
    if (registration.rows.length === 0) {
      return res.status(404).json({ error: 'Registration not found' });
    }
    if (registration.rows[0].user_id !== user_id) {
      return res.status(403).json({ error: 'You can only pay for your own registration' });
    }
    if (String(registration.rows[0].event_status || '').toLowerCase() === 'cancelled') {
      return res.status(400).json({ error: 'Cannot pay for a cancelled event' });
    }

    const existing = await db.query('SELECT id FROM payments WHERE registration_id = $1', [registration_id]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Payment already exists for this registration' });
    }

    const result = await db.query(
      `INSERT INTO payments (registration_id, amount, status, transaction_ref)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [registration_id, amount, 'completed', transaction_ref],
    );

    res.status(201).json({ message: 'Payment recorded successfully', payment: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
