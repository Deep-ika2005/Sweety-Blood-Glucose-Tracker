import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {
  app,
  initTestDb,
  resetTestDb,
  closeTestDb,
  registerUser,
  authHeader,
  dateString,
  postReading,
} from './helpers.js';

before(initTestDb);
beforeEach(async () => {
  await resetTestDb();
  await createFixture();
});
after(closeTestDb);

let alice = null;
let bob = null;

// Deterministic history for Alice. All dates are in the past.
const ALICE_READINGS = [
  // December 2025
  ['2025-12-25', 'before_breakfast', 150],
  // January 2026
  ['2026-01-31', 'before_breakfast', 300],
  // February 2026: 5 readings, sum 630, average 126.0, high 200, low 85
  ['2026-02-01', 'before_breakfast', 140],
  ['2026-02-01', 'after_breakfast', 200],
  ['2026-02-01', 'before_dinner', 85],
  ['2026-02-28', 'before_breakfast', 110],
  ['2026-02-28', 'after_dinner', 95],
  // March 2026
  ['2026-03-01', 'before_breakfast', 90],
  ['2026-03-01', 'after_breakfast', 120],
  ['2026-03-05', 'before_breakfast', 100],
  ['2026-03-05', 'after_breakfast', 100],
  ['2026-03-05', 'before_dinner', 101], // 100.333... -> 100.3
  ['2026-03-14', 'before_breakfast', 100],
  ['2026-03-14', 'after_breakfast', 150],
  ['2026-03-14', 'before_dinner', 70],
  ['2026-03-14', 'after_dinner', 160],
  ['2026-03-15', 'before_breakfast', 121],
  ['2026-03-15', 'after_breakfast', 130], // daily average 125.5
  // Leap day 2024
  ['2024-02-29', 'before_breakfast', 108],
];

async function createFixture() {
  const aliceAccount = await registerUser({ name: 'Alice Reports' });
  const bobAccount = await registerUser({ name: 'Bob Reports' });
  alice = { ...aliceAccount, auth: authHeader(aliceAccount.token) };
  bob = { ...bobAccount, auth: authHeader(bobAccount.token) };

  for (const [reading_date, slot, value] of ALICE_READINGS) {
    const res = await postReading(alice.token, { reading_date, slot, value });
    if (res.status !== 201) {
      throw new Error(`Fixture insert failed: ${reading_date} ${slot} -> ${res.status}`);
    }
  }

  // Bob's outlier must never leak into Alice's statistics
  const bobReading = await postReading(bob.token, {
    reading_date: '2026-03-15',
    slot: 'before_breakfast',
    value: 500,
  });
  if (bobReading.status !== 201) throw new Error('Bob fixture insert failed');
}

function getReport(path, token) {
  return request(app).get(path).set(authHeader(token));
}

describe('GET /api/reports/daily', () => {
  it('returns highest, lowest, average (1 decimal), total and individual readings with slots', async () => {
    const res = await getReport('/api/reports/daily?date=2026-03-15', alice.token);

    assert.equal(res.status, 200);
    const report = res.body.report;
    assert.equal(report.type, 'daily');
    assert.equal(report.date, '2026-03-15');
    assert.equal(report.from, '2026-03-15');
    assert.equal(report.to, '2026-03-15');
    assert.equal(report.highest, 130);
    assert.equal(report.lowest, 121);
    assert.equal(report.average, 125.5);
    assert.equal(report.total, 2);
    assert.equal(report.readings.length, 2);
    assert.deepEqual(
      report.readings.map((r) => ({ slot: r.slot, value: r.value, reading_date: r.reading_date })),
      [
        { slot: 'before_breakfast', value: 121, reading_date: '2026-03-15' },
        { slot: 'after_breakfast', value: 130, reading_date: '2026-03-15' },
      ],
    );
    // Bob's 500 reading on the same day is excluded
    assert.equal(report.readings.some((r) => r.value === 500), false);
  });

  it('rounds the average to one decimal place', async () => {
    const res = await getReport('/api/reports/daily?date=2026-03-05', alice.token);
    const report = res.body.report;

    assert.equal(report.total, 3);
    assert.equal(report.highest, 101);
    assert.equal(report.lowest, 100);
    assert.equal(report.average, 100.3); // 301 / 3 = 100.333...
  });

  it('lists all four slots in daily order when a day is full', async () => {
    const res = await getReport('/api/reports/daily?date=2026-03-14', alice.token);
    const report = res.body.report;

    assert.equal(report.total, 4);
    assert.equal(report.highest, 160);
    assert.equal(report.lowest, 70);
    assert.equal(report.average, 120); // (100+150+70+160)/4 = 120.0
    assert.deepEqual(
      report.readings.map((r) => [r.slot, r.value]),
      [
        ['before_breakfast', 100],
        ['after_breakfast', 150],
        ['before_dinner', 70],
        ['after_dinner', 160],
      ],
    );
  });

  it('returns an empty summary with null statistics for a day without readings', async () => {
    const res = await getReport('/api/reports/daily?date=2026-03-10', alice.token);
    assert.equal(res.status, 200);
    assert.deepEqual(
      {
        highest: res.body.report.highest,
        lowest: res.body.report.lowest,
        average: res.body.report.average,
        total: res.body.report.total,
        readings: res.body.report.readings,
      },
      { highest: null, lowest: null, average: null, total: 0, readings: [] },
    );
  });

  it("defaults to today's date when ?date is omitted", async () => {
    const today = dateString(0);
    await postReading(alice.token, { reading_date: today, slot: 'before_dinner', value: 123 });

    const res = await getReport('/api/reports/daily', alice.token);
    assert.equal(res.status, 200);
    assert.equal(res.body.report.date, today);
    assert.equal(res.body.report.total, 1);
    assert.equal(res.body.report.highest, 123);
    assert.equal(res.body.report.readings[0].slot, 'before_dinner');
  });
});

describe('GET /api/reports/month-to-date', () => {
  it('covers the 1st of the month through the selected date (inclusive)', async () => {
    // March 1..15: 90, 120, 100, 100, 101, 100, 150, 70, 160, 121, 130
    // total 11, sum 1242, average 112.909... -> 112.9, high 160, low 70
    const res = await getReport('/api/reports/month-to-date?date=2026-03-15', alice.token);

    assert.equal(res.status, 200);
    const report = res.body.report;
    assert.equal(report.type, 'month_to_date');
    assert.equal(report.date, '2026-03-15');
    assert.equal(report.from, '2026-03-01');
    assert.equal(report.to, '2026-03-15');
    assert.equal(report.highest, 160);
    assert.equal(report.lowest, 70);
    assert.equal(report.average, 112.9);
    assert.equal(report.total, 11);
  });

  it('stops at the selected date and starts at the 1st', async () => {
    const firstDay = await getReport('/api/reports/month-to-date?date=2026-03-01', alice.token);
    assert.equal(firstDay.body.report.from, '2026-03-01');
    assert.equal(firstDay.body.report.to, '2026-03-01');
    assert.equal(firstDay.body.report.total, 2);
    assert.equal(firstDay.body.report.highest, 120);
    assert.equal(firstDay.body.report.lowest, 90);
    assert.equal(firstDay.body.report.average, 105);

    const midMonth = await getReport('/api/reports/month-to-date?date=2026-03-05', alice.token);
    assert.equal(midMonth.body.report.total, 5);
    assert.equal(midMonth.body.report.highest, 120);
    assert.equal(midMonth.body.report.lowest, 90);
    assert.equal(midMonth.body.report.average, 102.2); // 511 / 5 = 102.2
  });

  it('includes the 1st of the month and excludes the previous month', async () => {
    const feb = await getReport('/api/reports/month-to-date?date=2026-02-28', alice.token);
    const report = feb.body.report;
    assert.equal(report.from, '2026-02-01');
    assert.equal(report.to, '2026-02-28');
    assert.equal(report.total, 5); // January's 300 is excluded
    assert.equal(report.highest, 200);
    assert.equal(report.lowest, 85);
    assert.equal(report.average, 126);
  });

  it("defaults to today's date when ?date is omitted", async () => {
    const today = dateString(0);
    const res = await getReport('/api/reports/month-to-date', alice.token);
    assert.equal(res.status, 200);
    assert.equal(res.body.report.to, today);
    assert.equal(res.body.report.from, `${today.slice(0, 7)}-01`);
  });
});

describe('GET /api/reports/previous-month', () => {
  it('covers the entire previous calendar month', async () => {
    const res = await getReport('/api/reports/previous-month?date=2026-03-15', alice.token);

    assert.equal(res.status, 200);
    const report = res.body.report;
    assert.equal(report.type, 'previous_month');
    assert.equal(report.from, '2026-02-01');
    assert.equal(report.to, '2026-02-28');
    assert.equal(report.total, 5);
    assert.equal(report.highest, 200);
    assert.equal(report.lowest, 85);
    assert.equal(report.average, 126); // 630 / 5 = 126.0
  });

  it('uses the whole month even when the selected date is mid-month', async () => {
    const res = await getReport('/api/reports/previous-month?date=2026-02-14', alice.token);
    assert.equal(res.body.report.from, '2026-01-01');
    assert.equal(res.body.report.to, '2026-01-31');
    assert.equal(res.body.report.total, 1);
    assert.equal(res.body.report.highest, 300);
    assert.equal(res.body.report.lowest, 300);
    assert.equal(res.body.report.average, 300);
  });

  it('rolls over from January to December of the previous year', async () => {
    const res = await getReport('/api/reports/previous-month?date=2026-01-15', alice.token);
    assert.equal(res.body.report.from, '2025-12-01');
    assert.equal(res.body.report.to, '2025-12-31');
    assert.equal(res.body.report.total, 1);
    assert.equal(res.body.report.highest, 150);
    assert.equal(res.body.report.lowest, 150);
    assert.equal(res.body.report.average, 150);
  });

  it('supports leap-year February (29 days)', async () => {
    const res = await getReport('/api/reports/previous-month?date=2024-03-10', alice.token);
    assert.equal(res.body.report.from, '2024-02-01');
    assert.equal(res.body.report.to, '2024-02-29');
    assert.equal(res.body.report.total, 1);
    assert.equal(res.body.report.highest, 108);
  });

  it('returns null statistics for an empty previous month', async () => {
    const res = await getReport('/api/reports/previous-month?date=2026-06-15', alice.token);
    assert.equal(res.status, 200);
    assert.equal(res.body.report.from, '2026-05-01');
    assert.equal(res.body.report.to, '2026-05-31');
    assert.deepEqual(
      {
        highest: res.body.report.highest,
        lowest: res.body.report.lowest,
        average: res.body.report.average,
        total: res.body.report.total,
      },
      { highest: null, lowest: null, average: null, total: 0 },
    );
  });
});

describe('Report validation and security', () => {
  it('rejects invalid date parameters on all three reports', async () => {
    for (const path of [
      '/api/reports/daily?date=2026-02-30',
      '/api/reports/month-to-date?date=15-03-2026',
      '/api/reports/previous-month?date=abc',
    ]) {
      const res = await getReport(path, alice.token);
      assert.equal(res.status, 400, `${path} should be rejected`);
      assert.match(res.body.error, /valid date/i);
    }
  });

  it('requires authentication for all three reports', async () => {
    for (const path of [
      '/api/reports/daily?date=2026-03-15',
      '/api/reports/month-to-date?date=2026-03-15',
      '/api/reports/previous-month?date=2026-03-15',
    ]) {
      const res = await request(app).get(path);
      assert.equal(res.status, 401, `${path} should require auth`);
    }
  });

  it("gives different users different report totals", async () => {
    const aliceDaily = await getReport('/api/reports/daily?date=2026-03-15', alice.token);
    const bobDaily = await getReport('/api/reports/daily?date=2026-03-15', bob.token);

    assert.equal(aliceDaily.body.report.total, 2);
    assert.equal(aliceDaily.body.report.highest, 130);
    assert.equal(bobDaily.body.report.total, 1);
    assert.equal(bobDaily.body.report.highest, 500);
  });
});
