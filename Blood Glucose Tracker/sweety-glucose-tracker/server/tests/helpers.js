import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import request from 'supertest';

const testsDir = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(testsDir, '..');

// Load server/.env, then force the app to use the dedicated TEST database
// BEFORE app.js / config/db.js are imported (so tests can never touch sweety_db).
dotenv.config({ path: path.resolve(serverDir, '.env'), quiet: true });

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL is missing from server/.env (see .env.example).');
}
if (process.env.TEST_DATABASE_URL === process.env.DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL must point to a separate database from DATABASE_URL.');
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: app } = await import('../app.js');
const { default: pool } = await import('../config/db.js');

export { app, pool };

let schemaSql = null;

/** Apply db/schema.sql to the test database. */
export async function initTestDb() {
  if (!schemaSql) {
    schemaSql = await fs.readFile(path.resolve(serverDir, 'db', 'schema.sql'), 'utf8');
  }
  await pool.query(schemaSql);
}

/** Wipe all rows and reset ids between tests. */
export async function resetTestDb() {
  await pool.query('TRUNCATE readings, users RESTART IDENTITY CASCADE');
}

export async function closeTestDb() {
  await pool.end();
}

let emailCounter = 0;

export function uniqueEmail(prefix = 'user') {
  emailCounter += 1;
  return `${prefix}.${emailCounter}.${Date.now()}@example.test`;
}

/** Register a fresh user through the real API and return { token, user, ... }. */
export async function registerUser(overrides = {}) {
  const payload = {
    name: 'Test User',
    email: uniqueEmail(),
    password: 'Password123',
    ...overrides,
  };

  const res = await request(app).post('/api/auth/register').send(payload);
  if (res.status !== 201) {
    throw new Error(`registerUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return { ...res.body, password: payload.password, email: payload.email };
}

/** Authorization header for supertest requests. */
export function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

/** Local-calendar date string (YYYY-MM-DD) for today plus an optional day offset. */
export function dateString(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** POST a reading with the given token; returns the supertest response. */
export function postReading(token, payload) {
  return request(app).post('/api/readings').set(authHeader(token)).send(payload);
}
