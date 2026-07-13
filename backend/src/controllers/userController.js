import db from '../config/database.js';

// GET /api/users?role=judge
export const getUsers = async (req, res) => {
  const { role } = req.query;
  const allowedRoles = ['admin', 'organizer', 'participant', 'judge', 'sponsor'];

  if (role && !allowedRoles.includes(role)) {
    return res.status(400).json({ error: `role must be one of: ${allowedRoles.join(', ')}` });
  }

  try {
    const params = [];
    let where = '';

    if (role) {
      params.push(role);
      where = 'WHERE role = $1';
    }

    const result = await db.query(
      `SELECT id, name, email, role, created_at
       FROM users
       ${where}
       ORDER BY name ASC`,
      params,
    );

    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
