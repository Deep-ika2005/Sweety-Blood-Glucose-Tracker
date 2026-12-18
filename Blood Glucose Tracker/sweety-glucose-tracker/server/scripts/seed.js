import '../config/loadEnv.js';
import bcrypt from 'bcrypt';
import pool from '../config/db.js';

/**
 * Seed script (idempotent - safe to run any number of times).
 *
 * Creates/refreshes the demo account:
 *   email:    demo@sweety.test
 *   password: Demo@1234
 *
 * and replaces its readings with deterministic sample data covering:
 *   - the whole previous calendar month
 *   - the current month up to yesterday
 *   - today (3 of the 4 slots, leaving "after dinner" free to add)
 */
export const DEMO_USER = {
  name: 'Demo User',
  email: 'demo@sweety.test',
  password: 'Demo@1234',
};

const SLOTS = ['before_breakfast', 'after_breakfast', 'before_dinner', 'after_dinner'];

/** Small deterministic PRNG so every seed run produces the same history. */
function mulberry32(seed) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateReadings(today) {
  const rand = mulberry32(20261218);
  const rows = [];

  function addDay(dateStr, slots, bias = 0) {
    for (const slot of slots) {
      const base = slot.startsWith('before') ? 94 : 138;
      let value = Math.round(base + bias + (rand() * 44 - 22));
      if (rand() < 0.12) value += 45; // occasional high reading
      value = Math.min(260, Math.max(64, value));
      rows.push({ reading_date: dateStr, slot, value });
    }
  }

  // 1) Previous calendar month
  const prevFirst = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const prevYear = prevFirst.getFullYear();
  const prevMonth = prevFirst.getMonth();
  const daysInPrevMonth = new Date(prevYear, prevMonth + 1, 0).getDate();

  for (let day = 1; day <= daysInPrevMonth; day += 1) {
    if (day % 9 === 0) continue; // a few missed days for realism
    const date = new Date(prevYear, prevMonth, day);
    const isWeekend = date.getDay() === 0 || date.getDay() === 6;
    const slots = isWeekend
      ? ['before_breakfast', 'after_dinner']
      : SLOTS;
    addDay(toDateString(date), slots, day % 5 === 0 ? 8 : 0);
  }

  // 2) Current month, days before today
  for (let day = 1; day < today.getDate(); day += 1) {
    if (day % 6 === 0) continue;
    const date = new Date(today.getFullYear(), today.getMonth(), day);
    const isWeekend = date.getDay() === 0 || date.getDay() === 6;
    const slots = isWeekend
      ? ['before_breakfast', 'after_dinner']
      : ['before_breakfast', 'after_breakfast', 'after_dinner'];
    addDay(toDateString(date), slots);
  }

  // 3) Today: morning + afternoon slots, "after_dinner" intentionally left open
  addDay(toDateString(today), ['before_breakfast', 'after_breakfast', 'before_dinner']);

  return rows;
}

async function seed() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const passwordHash = await bcrypt.hash(DEMO_USER.password, 10);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Create the demo user, or refresh its name/password if it already exists
    const userResult = await client.query(
      `INSERT INTO users (name, email, password)
       VALUES ($1, $2, $3)
       ON CONFLICT (email)
       DO UPDATE SET name = EXCLUDED.name, password = EXCLUDED.password
       RETURNING id`,
      [DEMO_USER.name, DEMO_USER.email, passwordHash],
    );
    const userId = userResult.rows[0].id;

    // Replace only this user's readings
    await client.query('DELETE FROM readings WHERE user_id = $1', [userId]);

    const rows = generateReadings(today);
    for (const row of rows) {
      await client.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4)`,
        [userId, row.reading_date, row.slot, row.value],
      );
    }

    await client.query('COMMIT');

    const todayStr = toDateString(today);
    const todaysCount = rows.filter((r) => r.reading_date === todayStr).length;
    console.log(`Seeded ${rows.length} readings for ${DEMO_USER.email} (${todaysCount} today).`);
    console.log(`Demo login -> email: ${DEMO_USER.email} | password: ${DEMO_USER.password}`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

seed()
  .catch((err) => {
    if (err.code === '42P01') {
      console.error('Tables are missing. Run "npm run db:init" before "npm run seed".');
    } else if (err.code === '3D000') {
      console.error('Database not found. Run server/db/setup.sql as postgres first (see README).');
    } else {
      console.error('Seed failed:', err.message);
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
