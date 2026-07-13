import pg from 'pg';
import 'dotenv/config';

const { Pool } = pg;

// Local PostgreSQL connection using individual parameters
const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     process.env.DB_PORT     || 5432,
  database: process.env.DB_NAME     || 'nescon_db',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

pool.connect()
  .then(client => {
    console.log('✅ PostgreSQL connected');
    client.release();
  })
  .catch(err => console.error('❌ DB connection error:', err.message));

export default pool;
