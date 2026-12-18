import pg from 'pg';

const { Pool } = pg;

// Return DATE columns as plain 'YYYY-MM-DD' strings instead of JS Date objects.
// This keeps date handling timezone-free from the database all the way to React.
pg.types.setTypeParser(1082, (value) => value);

if (!process.env.DATABASE_URL) {
  // Fail loudly at startup rather than on the first request.
  console.warn('[db] DATABASE_URL is not set. Copy .env.example to server/.env first.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30_000,
});

pool.on('error', (err) => {
  console.error('[db] Unexpected error on idle PostgreSQL client:', err.message);
});

export default pool;
