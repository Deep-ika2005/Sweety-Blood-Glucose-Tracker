import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import {
  app,
  pool,
  initTestDb,
  resetTestDb,
  closeTestDb,
  registerUser,
  authHeader,
  postReading,
} from './helpers.js';

before(initTestDb);
beforeEach(resetTestDb);
after(closeTestDb);

const DATE = '2026-02-14';

async function setupTwoUsers() {
  const alice = await registerUser({ name: 'Alice' });
  const bob = await registerUser({ name: 'Bob' });

  const seeded = await postReading(alice.token, {
    reading_date: DATE,
    slot: 'before_breakfast',
    value: 112,
  });
  assert.equal(seeded.status, 201);

  return {
    alice: { ...alice, auth: authHeader(alice.token) },
    bob: { ...bob, auth: authHeader(bob.token) },
    aliceReadingId: seeded.body.reading.id,
  };
}

describe('User data isolation', () => {
  it("does not list another user's readings", async () => {
    const { alice, bob } = await setupTwoUsers();

    const bobList = await request(app).get('/api/readings').set(bob.auth);
    assert.equal(bobList.status, 200);
    assert.deepEqual(bobList.body.readings, []);

    const aliceList = await request(app).get('/api/readings').set(alice.auth);
    assert.equal(aliceList.body.readings.length, 1);
  });

  it("prevents editing another user's reading (404, data untouched)", async () => {
    const { bob, aliceReadingId } = await setupTwoUsers();

    const res = await request(app)
      .put(`/api/readings/${aliceReadingId}`)
      .set(bob.auth)
      .send({ reading_date: DATE, slot: 'before_breakfast', value: 555 });

    assert.equal(res.status, 404);
    assert.match(res.body.error, /not found/i);

    const [row] = (await pool.query('SELECT value FROM readings WHERE id = $1', [aliceReadingId])).rows;
    assert.equal(row.value, 112);
  });

  it("prevents deleting another user's reading (404, row still exists)", async () => {
    const { bob, aliceReadingId } = await setupTwoUsers();

    const res = await request(app).delete(`/api/readings/${aliceReadingId}`).set(bob.auth);
    assert.equal(res.status, 404);

    const count = await pool.query('SELECT COUNT(*)::int AS count FROM readings WHERE id = $1', [aliceReadingId]);
    assert.equal(count.rows[0].count, 1);
  });

  it('lets each user record the same slot and date independently', async () => {
    const { bob } = await setupTwoUsers();

    const res = await postReading(bob.token, {
      reading_date: DATE,
      slot: 'before_breakfast',
      value: 90,
    });
    assert.equal(res.status, 201);

    const total = await pool.query('SELECT COUNT(*)::int AS count FROM readings WHERE reading_date = $1', [DATE]);
    assert.equal(total.rows[0].count, 2);
  });

  it("excludes other users' readings from every report", async () => {
    const { alice, bob } = await setupTwoUsers();

    // Bob's daily report is empty, even though Alice has a reading that day
    const bobDaily = await request(app).get(`/api/reports/daily?date=${DATE}`).set(bob.auth);
    assert.equal(bobDaily.status, 200);
    assert.equal(bobDaily.body.report.total, 0);
    assert.equal(bobDaily.body.report.highest, null);
    assert.equal(bobDaily.body.report.lowest, null);
    assert.equal(bobDaily.body.report.average, null);
    assert.deepEqual(bobDaily.body.report.readings, []);

    // Bob's month-to-date and previous-month reports are empty as well
    const bobMtd = await request(app).get('/api/reports/month-to-date?date=2026-02-20').set(bob.auth);
    assert.equal(bobMtd.body.report.total, 0);
    assert.equal(bobMtd.body.report.average, null);

    const bobPrev = await request(app).get('/api/reports/previous-month?date=2026-03-05').set(bob.auth);
    assert.equal(bobPrev.body.report.from, '2026-02-01');
    assert.equal(bobPrev.body.report.to, '2026-02-28');
    assert.equal(bobPrev.body.report.total, 0);

    // Alice sees only her own reading
    const aliceDaily = await request(app).get(`/api/reports/daily?date=${DATE}`).set(alice.auth);
    assert.equal(aliceDaily.body.report.total, 1);
    assert.equal(aliceDaily.body.report.highest, 112);
    assert.equal(aliceDaily.body.report.readings.length, 1);
  });

  it('rejects a token that was signed for a user id that no longer exists', async () => {
    const ghostToken = jwt.sign({ id: 999999 }, process.env.JWT_SECRET, { expiresIn: '1h' });

    const me = await request(app).get('/api/auth/me').set(authHeader(ghostToken));
    assert.equal(me.status, 401);

    const list = await request(app).get('/api/readings').set(authHeader(ghostToken));
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.readings, []);
  });
});
