import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import {
  app,
  pool,
  initTestDb,
  resetTestDb,
  closeTestDb,
  registerUser,
  authHeader,
  uniqueEmail,
} from './helpers.js';

before(initTestDb);
beforeEach(resetTestDb);
after(closeTestDb);

describe('POST /api/auth/register', () => {
  it('creates an account, returns a JWT and never exposes the password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '  Asha   Rao ',
      email: 'Asha@Example.COM',
      password: 'StrongPass1',
    });

    assert.equal(res.status, 201);
    assert.equal(typeof res.body.token, 'string');
    assert.equal(res.body.user.name, 'Asha Rao');
    assert.equal(res.body.user.email, 'asha@example.com');
    assert.equal(res.body.user.password, undefined);
    assert.equal(res.body.user.created_at !== undefined, true);

    const dbUser = await pool.query('SELECT * FROM users WHERE id = $1', [res.body.user.id]);
    assert.equal(dbUser.rowCount, 1);
    assert.notEqual(dbUser.rows[0].password, 'StrongPass1');
    assert.match(dbUser.rows[0].password, /^\$2[aby]\$/);
    assert.equal(await bcrypt.compare('StrongPass1', dbUser.rows[0].password), true);

    // The returned token authenticates protected requests
    const me = await request(app).get('/api/auth/me').set(authHeader(res.body.token));
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'asha@example.com');
  });

  it('rejects a duplicate email regardless of letter case', async () => {
    const email = uniqueEmail('dupe');
    const first = await request(app).post('/api/auth/register').send({
      name: 'First User',
      email,
      password: 'Password123',
    });
    assert.equal(first.status, 201);

    const second = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: email.toUpperCase(),
      password: 'Password456',
    });
    assert.equal(second.status, 409);
    assert.match(second.body.error, /already exists/i);

    const count = await pool.query('SELECT COUNT(*)::int AS count FROM users');
    assert.equal(count.rows[0].count, 1);
  });

  it('rejects missing or invalid name, email and password with field errors', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });

    assert.equal(res.status, 400);
    assert.equal(typeof res.body.error, 'string');
    const fields = res.body.errors.map((e) => e.field).sort();
    assert.deepEqual(fields, ['email', 'name', 'password']);
  });

  it('rejects an empty body', async () => {
    const res = await request(app).post('/api/auth/register').send({});
    assert.equal(res.status, 400);
    const fields = res.body.errors.map((e) => e.field).sort();
    assert.deepEqual(fields, ['email', 'name', 'password']);
  });

  it('rejects a password longer than 72 characters', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Long Password',
      email: uniqueEmail('long'),
      password: 'x'.repeat(73),
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.errors[0].field, 'password');
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials (email is case-insensitive)', async () => {
    const user = await registerUser({ name: 'Login User', password: 'LoginPass1' });

    const res = await request(app).post('/api/auth/login').send({
      email: user.email.toUpperCase(),
      password: 'LoginPass1',
    });

    assert.equal(res.status, 200);
    assert.equal(typeof res.body.token, 'string');
    assert.equal(res.body.user.id, user.user.id);
    assert.equal(res.body.user.email, user.email);
    assert.equal(res.body.user.password, undefined);

    const payload = jwt.verify(res.body.token, process.env.JWT_SECRET);
    assert.equal(payload.id, user.user.id);
  });

  it('returns the same 401 for a wrong password and an unknown email', async () => {
    const user = await registerUser({ password: 'LoginPass1' });

    const wrongPassword = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: 'WrongPass1',
    });
    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.test',
      password: 'LoginPass1',
    });

    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPassword.body.error, 'Invalid email or password');
    assert.deepEqual(wrongPassword.body, unknownEmail.body);
  });

  it('validates that email and password are provided', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    assert.equal(res.status, 400);
    const fields = res.body.errors.map((e) => e.field).sort();
    assert.deepEqual(fields, ['email', 'password']);
  });
});

describe('GET /api/auth/me (JWT middleware)', () => {
  it('returns the signed-in user for a valid token', async () => {
    const user = await registerUser({ name: 'Me User' });
    const res = await request(app).get('/api/auth/me').set(authHeader(user.token));
    assert.equal(res.status, 200);
    assert.deepEqual(
      { id: res.body.user.id, name: res.body.user.name, email: res.body.user.email },
      { id: user.user.id, name: 'Me User', email: user.email },
    );
  });

  it('rejects requests without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
    assert.match(res.body.error, /authentication required/i);
  });

  it('rejects tokens signed with the wrong secret', async () => {
    const user = await registerUser();
    const forged = jwt.sign({ id: user.user.id }, 'not-the-real-secret', { expiresIn: '1h' });
    const res = await request(app).get('/api/auth/me').set(authHeader(forged));
    assert.equal(res.status, 401);
  });

  it('rejects expired tokens', async () => {
    const user = await registerUser();
    const expired = jwt.sign({ id: user.user.id }, process.env.JWT_SECRET, { expiresIn: -10 });
    const res = await request(app).get('/api/auth/me').set(authHeader(expired));
    assert.equal(res.status, 401);
    assert.match(res.body.error, /invalid or expired/i);
  });

  it('rejects malformed Authorization headers', async () => {
    const user = await registerUser();
    const res = await request(app).get('/api/auth/me').set('Authorization', `Token ${user.token}`);
    assert.equal(res.status, 401);
  });
});
