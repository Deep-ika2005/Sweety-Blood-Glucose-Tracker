import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {
  app,
  pool,
  initTestDb,
  resetTestDb,
  closeTestDb,
  registerUser,
  authHeader,
  dateString,
  postReading,
} from './helpers.js';

before(initTestDb);
beforeEach(resetTestDb);
after(closeTestDb);

const ALL_SLOTS = ['before_breakfast', 'after_breakfast', 'before_dinner', 'after_dinner'];
const PAST_DATE = '2026-03-10';
const PAST_DATE_2 = '2026-03-12';

async function setupUser() {
  const account = await registerUser({ name: 'Reading User' });
  return { token: account.token, user: account.user, auth: authHeader(account.token) };
}

describe('Readings API - authentication', () => {
  it('rejects every reading endpoint without a token', async () => {
    const list = await request(app).get('/api/readings');
    const create = await request(app).post('/api/readings').send({ reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });
    const update = await request(app).put('/api/readings/1').send({ reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });
    const remove = await request(app).delete('/api/readings/1');

    for (const res of [list, create, update, remove]) {
      assert.equal(res.status, 401);
      assert.match(res.body.error, /authentication required/i);
    }
  });

  it('rejects a garbage token', async () => {
    const res = await request(app).get('/api/readings').set('Authorization', 'Bearer not.a.jwt');
    assert.equal(res.status, 401);
  });
});

describe('POST /api/readings - creating readings', () => {
  it('creates a reading and returns it with 201', async () => {
    const { token, auth } = await setupUser();

    const res = await postReading(token, {
      reading_date: PAST_DATE,
      slot: 'before_breakfast',
      value: 118,
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.reading.id, 1);
    assert.equal(res.body.reading.reading_date, PAST_DATE);
    assert.equal(res.body.reading.slot, 'before_breakfast');
    assert.equal(res.body.reading.value, 118);
    assert.equal(typeof res.body.reading.created_at, 'string');

    const list = await request(app).get('/api/readings').set(auth);
    assert.equal(list.body.readings.length, 1);
    assert.equal(list.body.readings[0].value, 118);
  });

  it('accepts numeric strings and the boundary values 40 and 600', async () => {
    const { token } = await setupUser();

    const low = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 40 });
    const high = await postReading(token, { reading_date: PAST_DATE, slot: 'after_breakfast', value: 600 });
    const asString = await postReading(token, { reading_date: PAST_DATE, slot: 'before_dinner', value: '120' });

    assert.equal(low.status, 201);
    assert.equal(low.body.reading.value, 40);
    assert.equal(high.status, 201);
    assert.equal(high.body.reading.value, 600);
    assert.equal(asString.status, 201);
    assert.equal(asString.body.reading.value, 120);
  });

  it('rejects non-integer, out-of-range and missing glucose values', async () => {
    const { token } = await setupUser();

    const badValues = [
      ['below range (39)', 39],
      ['above range (601)', 601],
      ['zero', 0],
      ['negative', -40],
      ['decimal number', 75.5],
      ['decimal string', '75.5'],
      ['text', 'abc'],
      ['empty string', ''],
      ['null', null],
      ['boolean', true],
    ];

    for (const [label, value] of badValues) {
      const res = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value });
      assert.equal(res.status, 400, `${label} should be rejected`);
      assert.equal(res.body.errors[0].field, 'value', `${label} should report the value field`);
    }

    const missing = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast' });
    assert.equal(missing.status, 400);
    assert.equal(missing.body.errors[0].field, 'value');

    const count = await pool.query('SELECT COUNT(*)::int AS count FROM readings');
    assert.equal(count.rows[0].count, 0);
  });

  it('gives specific messages for non-integer and out-of-range values', async () => {
    const { token } = await setupUser();

    const decimal = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 75.5 });
    assert.match(decimal.body.error, /whole number/i);

    const tooHigh = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 601 });
    assert.match(tooHigh.body.error, /between 40 and 600/);

    const tooLow = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 39 });
    assert.match(tooLow.body.error, /between 40 and 600/);
  });

  it('rejects unknown or missing slots', async () => {
    const { token } = await setupUser();

    for (const slot of ['midnight', 'Before_Breakfast', '', undefined]) {
      const res = await postReading(token, { reading_date: PAST_DATE, slot, value: 100 });
      assert.equal(res.status, 400, `slot ${String(slot)} should be rejected`);
      assert.equal(res.body.errors[0].field, 'slot');
    }
  });

  it('rejects malformed, impossible and missing dates', async () => {
    const { token } = await setupUser();

    for (const reading_date of ['15-12-2026', '2026-02-30', '2026-13-01', '2026-3-5', '', undefined]) {
      const res = await postReading(token, { reading_date, slot: 'before_breakfast', value: 100 });
      assert.equal(res.status, 400, `date ${String(reading_date)} should be rejected`);
      assert.equal(res.body.errors[0].field, 'reading_date');
    }
  });

  it('rejects future dates', async () => {
    const { token } = await setupUser();
    const tomorrow = dateString(1);

    const res = await postReading(token, { reading_date: tomorrow, slot: 'before_breakfast', value: 100 });
    assert.equal(res.status, 400);
    assert.equal(res.body.errors[0].field, 'reading_date');
    assert.match(res.body.error, /future/i);
  });

  it("accepts today's date", async () => {
    const { token } = await setupUser();
    const res = await postReading(token, { reading_date: dateString(0), slot: 'before_breakfast', value: 100 });
    assert.equal(res.status, 201);
  });

  it('rejects a duplicate slot on the same date with 409', async () => {
    const { token } = await setupUser();

    const first = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });
    assert.equal(first.status, 201);

    const duplicate = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 130 });
    assert.equal(duplicate.status, 409);
    assert.match(duplicate.body.error, /already have a reading for this slot/i);

    const count = await pool.query('SELECT COUNT(*)::int AS count FROM readings');
    assert.equal(count.rows[0].count, 1);
  });

  it('allows the same slot on a different date, and other slots on the same date', async () => {
    const { token } = await setupUser();

    const a = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });
    const b = await postReading(token, { reading_date: PAST_DATE, slot: 'after_breakfast', value: 140 });
    const c = await postReading(token, { reading_date: PAST_DATE_2, slot: 'before_breakfast', value: 98 });

    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
    assert.equal(c.status, 201);
  });

  it('allows at most four readings per day and rejects a fifth', async () => {
    const { token } = await setupUser();

    for (const slot of ALL_SLOTS) {
      const res = await postReading(token, { reading_date: PAST_DATE, slot, value: 110 });
      assert.equal(res.status, 201, `${slot} should be accepted`);
    }

    // The day is full: any further attempt is rejected and nothing is stored
    const fifth = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 150 });
    assert.equal(fifth.status, 409);

    const count = await pool.query(
      'SELECT COUNT(*)::int AS count FROM readings WHERE reading_date = $1',
      [PAST_DATE],
    );
    assert.equal(count.rows[0].count, 4);
  });

  it('enforces value, slot and duplicate rules at the database level too', async () => {
    const { user, token } = await setupUser();
    await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });

    await assert.rejects(
      pool.query('INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)', [user.id, PAST_DATE, 'after_breakfast', 35]),
      (err) => err.code === '23514',
    );
    await assert.rejects(
      pool.query('INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)', [user.id, PAST_DATE, 'midnight', 100]),
      (err) => err.code === '23514',
    );
    await assert.rejects(
      pool.query('INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)', [user.id, PAST_DATE, 'before_breakfast', 120]),
      (err) => err.code === '23505',
    );
  });
});

describe('GET /api/readings - listing and filters', () => {
  it('lists newest date first with slots in daily order', async () => {
    const { token, auth } = await setupUser();

    await postReading(token, { reading_date: PAST_DATE, slot: 'after_dinner', value: 150 });
    await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 95 });
    await postReading(token, { reading_date: PAST_DATE_2, slot: 'before_breakfast', value: 100 });

    const res = await request(app).get('/api/readings').set(auth);
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.readings.map((r) => [r.reading_date, r.slot, r.value]),
      [
        [PAST_DATE_2, 'before_breakfast', 100],
        [PAST_DATE, 'before_breakfast', 95],
        [PAST_DATE, 'after_dinner', 150],
      ],
    );
  });

  it('supports date, from and to filters', async () => {
    const { token, auth } = await setupUser();
    await postReading(token, { reading_date: '2026-03-01', slot: 'before_breakfast', value: 90 });
    await postReading(token, { reading_date: '2026-03-05', slot: 'before_breakfast', value: 100 });
    await postReading(token, { reading_date: '2026-03-10', slot: 'before_breakfast', value: 110 });

    const exact = await request(app).get('/api/readings?date=2026-03-05').set(auth);
    assert.deepEqual(exact.body.readings.map((r) => r.value), [100]);

    const range = await request(app).get('/api/readings?from=2026-03-02&to=2026-03-10').set(auth);
    assert.deepEqual(range.body.readings.map((r) => r.value), [110, 100]);
  });

  it('rejects invalid filters', async () => {
    const { auth } = await setupUser();

    const badDate = await request(app).get('/api/readings?date=2026-02-30').set(auth);
    assert.equal(badDate.status, 400);

    const badRange = await request(app).get('/api/readings?from=2026-03-10&to=2026-03-01').set(auth);
    assert.equal(badRange.status, 400);
    assert.match(badRange.body.error, /on or before/i);
  });

  it('returns an empty array when there are no readings', async () => {
    const { auth } = await setupUser();
    const res = await request(app).get('/api/readings').set(auth);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.readings, []);
  });
});

describe('PUT /api/readings/:id - editing readings', () => {
  it('updates the value of the signed-in user\'s reading', async () => {
    const { token, auth } = await setupUser();
    const created = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });

    const res = await request(app)
      .put(`/api/readings/${created.body.reading.id}`)
      .set(auth)
      .send({ reading_date: PAST_DATE, slot: 'before_breakfast', value: 135 });

    assert.equal(res.status, 200);
    assert.equal(res.body.reading.value, 135);
    assert.equal(res.body.reading.reading_date, PAST_DATE);

    const list = await request(app).get('/api/readings').set(auth);
    assert.equal(list.body.readings[0].value, 135);
  });

  it('can move a reading to a free date and slot', async () => {
    const { token, auth } = await setupUser();
    const created = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });

    const res = await request(app)
      .put(`/api/readings/${created.body.reading.id}`)
      .set(auth)
      .send({ reading_date: PAST_DATE_2, slot: 'after_dinner', value: 100 });

    assert.equal(res.status, 200);
    assert.equal(res.body.reading.reading_date, PAST_DATE_2);
    assert.equal(res.body.reading.slot, 'after_dinner');
  });

  it('validates the payload on update and leaves the reading unchanged', async () => {
    const { token, auth } = await setupUser();
    const created = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });

    const res = await request(app)
      .put(`/api/readings/${created.body.reading.id}`)
      .set(auth)
      .send({ reading_date: dateString(3), slot: 'before_breakfast', value: 999 });

    assert.equal(res.status, 400);
    const fields = res.body.errors.map((e) => e.field).sort();
    assert.deepEqual(fields, ['reading_date', 'value']);

    const [row] = (await pool.query('SELECT value FROM readings WHERE id = $1', [created.body.reading.id])).rows;
    assert.equal(row.value, 100);
  });

  it('rejects moving a reading onto an occupied slot on the same date', async () => {
    const { token, auth } = await setupUser();
    await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });
    const second = await postReading(token, { reading_date: PAST_DATE, slot: 'after_breakfast', value: 140 });

    const res = await request(app)
      .put(`/api/readings/${second.body.reading.id}`)
      .set(auth)
      .send({ reading_date: PAST_DATE, slot: 'before_breakfast', value: 140 });

    assert.equal(res.status, 409);
    assert.match(res.body.error, /already have a reading for this slot/i);
  });

  it('rejects moving a reading to a day that already has four readings', async () => {
    const { token, auth } = await setupUser();
    for (const slot of ALL_SLOTS) {
      await postReading(token, { reading_date: PAST_DATE, slot, value: 110 });
    }
    const other = await postReading(token, { reading_date: PAST_DATE_2, slot: 'before_breakfast', value: 99 });

    const res = await request(app)
      .put(`/api/readings/${other.body.reading.id}`)
      .set(auth)
      .send({ reading_date: PAST_DATE, slot: 'before_breakfast', value: 99 });

    assert.equal(res.status, 409);

    const [row] = (await pool.query('SELECT reading_date FROM readings WHERE id = $1', [other.body.reading.id])).rows;
    assert.equal(row.reading_date, PAST_DATE_2);
  });

  it('returns 404 for a missing reading and 400 for a non-numeric id', async () => {
    const { auth } = await setupUser();

    const missing = await request(app)
      .put('/api/readings/99999')
      .set(auth)
      .send({ reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });
    assert.equal(missing.status, 404);

    const invalid = await request(app)
      .put('/api/readings/abc')
      .set(auth)
      .send({ reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });
    assert.equal(invalid.status, 400);
  });
});

describe('DELETE /api/readings/:id - deleting readings', () => {
  it('deletes the signed-in user\'s reading and returns 204', async () => {
    const { token, auth } = await setupUser();
    const created = await postReading(token, { reading_date: PAST_DATE, slot: 'before_breakfast', value: 100 });
    const id = created.body.reading.id;

    const res = await request(app).delete(`/api/readings/${id}`).set(auth);
    assert.equal(res.status, 204);

    const count = await pool.query('SELECT COUNT(*)::int AS count FROM readings WHERE id = $1', [id]);
    assert.equal(count.rows[0].count, 0);

    const again = await request(app).delete(`/api/readings/${id}`).set(auth);
    assert.equal(again.status, 404);
  });

  it('returns 404 for a missing reading and 400 for a non-numeric id', async () => {
    const { auth } = await setupUser();
    const missing = await request(app).delete('/api/readings/424242').set(auth);
    assert.equal(missing.status, 404);

    const invalid = await request(app).delete('/api/readings/-1').set(auth);
    assert.equal(invalid.status, 400);
  });
});
