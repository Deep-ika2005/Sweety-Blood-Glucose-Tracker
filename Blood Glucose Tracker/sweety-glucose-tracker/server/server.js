import './config/loadEnv.js';
import app from './app.js';
import pool from './config/db.js';

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('[db] Connected to PostgreSQL');
  } catch (err) {
    console.error('[db] Could not connect to PostgreSQL:', err.message);
    console.error('     Check DATABASE_URL in server/.env and make sure the database is set up (see README).');
  }

  app.listen(PORT, () => {
    console.log(`Sweety API listening on http://localhost:${PORT}`);
  });
}

start();
