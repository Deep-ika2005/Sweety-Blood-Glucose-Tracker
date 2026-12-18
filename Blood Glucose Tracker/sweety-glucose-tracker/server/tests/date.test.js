import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidDateString,
  todayLocalString,
  getMonthToDateRange,
  getPreviousMonthRange,
} from '../utils/date.js';

describe('isValidDateString', () => {
  it('accepts real calendar dates in YYYY-MM-DD format', () => {
    assert.equal(isValidDateString('2026-12-15'), true);
    assert.equal(isValidDateString('2024-02-29'), true); // leap day
    assert.equal(isValidDateString('2026-01-31'), true);
  });

  it('rejects impossible dates and malformed strings', () => {
    for (const bad of ['2026-02-30', '2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '15-12-2026', '2026-12-15T00:00:00Z', '', null, undefined, 20261215, '2026-1-5']) {
      assert.equal(isValidDateString(bad), false, `expected ${String(bad)} to be invalid`);
    }
  });
});

describe('todayLocalString', () => {
  it('formats the local date as YYYY-MM-DD', () => {
    assert.equal(todayLocalString(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
    assert.equal(todayLocalString(new Date(2026, 11, 31, 0, 5)), '2026-12-31');
  });
});

describe('getMonthToDateRange', () => {
  it('runs from the 1st of the month through the selected date', () => {
    assert.deepEqual(getMonthToDateRange('2026-03-15'), { from: '2026-03-01', to: '2026-03-15' });
    assert.deepEqual(getMonthToDateRange('2026-03-01'), { from: '2026-03-01', to: '2026-03-01' });
  });
});

describe('getPreviousMonthRange', () => {
  it('returns the full previous month', () => {
    assert.deepEqual(getPreviousMonthRange('2026-03-15'), { from: '2026-02-01', to: '2026-02-28' });
    assert.deepEqual(getPreviousMonthRange('2026-08-01'), { from: '2026-07-01', to: '2026-07-31' });
  });

  it('rolls over from January to December of the previous year', () => {
    assert.deepEqual(getPreviousMonthRange('2026-01-15'), { from: '2025-12-01', to: '2025-12-31' });
  });

  it('handles leap years (February has 29 days)', () => {
    assert.deepEqual(getPreviousMonthRange('2024-03-10'), { from: '2024-02-01', to: '2024-02-29' });
    assert.deepEqual(getPreviousMonthRange('2028-03-01'), { from: '2028-02-01', to: '2028-02-29' });
    assert.deepEqual(getPreviousMonthRange('2026-03-01'), { from: '2026-02-01', to: '2026-02-28' });
  });
});
