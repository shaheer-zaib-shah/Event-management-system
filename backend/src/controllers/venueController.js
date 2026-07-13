import db from '../config/database.js';

// GET /api/venues
export const getVenues = async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM venues ORDER BY name ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/venues  (admin only)
export const createVenue = async (req, res) => {
  const { name, location, capacity } = req.body;

  if (!name || !location) {
    return res.status(400).json({
      error: 'name and location are required',
    });
  }

  try {
    const result = await db.query(
      `INSERT INTO venues (name, location, capacity)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name, location, capacity || null],
    );
    res.status(201).json({
      message: 'Venue created successfully',
      venue: result.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/venues/:id  (admin only)
export const updateVenue = async (req, res) => {
  const { id } = req.params;
  const { name, location, capacity } = req.body;

  if (!name || !location) {
    return res.status(400).json({
      error: 'name and location are required',
    });
  }

  try {
    const result = await db.query(
      `UPDATE venues
       SET name = $1, location = $2, capacity = $3
       WHERE id = $4
       RETURNING *`,
      [name, location, capacity || null, id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Venue not found' });
    }
    res.json({
      message: 'Venue updated successfully',
      venue: result.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/venues/:id  (admin only)
export const deleteVenue = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await db.query(
      'DELETE FROM venues WHERE id = $1 RETURNING id',
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Venue not found' });
    }
    res.json({ message: 'Venue deleted successfully' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(400).json({
        error: 'Cannot delete venue — it has events assigned to it'
      });
    }
    res.status(500).json({ error: err.message });
  }
};
