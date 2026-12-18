import '../config/loadEnv.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from '../config/db.js';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(scriptsDir, '..', 'db', 'schema.sql');

async function main() {
  const schema = await fs.readFile(schemaPath, 'utf8');
  await pool.query(schema);
  console.log('Database schema is up to date (users, readings).');
}

main()
  .catch((err) => {
    if (err.code === '3D000') {
      console.error('The database in DATABASE_URL does not exist yet.');
      console.error('Run the one-time setup as the postgres superuser first:');
      console.error('  psql -U postgres -h localhost -f server/db/setup.sql');
    } else if (err.code === '28P01' || err.code === '28000') {
      console.error('PostgreSQL rejected the credentials in server/.env (check DATABASE_URL).');
    } else {
      console.error('Failed to apply schema:', err.message);
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
