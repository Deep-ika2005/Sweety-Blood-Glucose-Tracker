import { describe, expect, it } from 'vitest';
import {
  formatAverage,
  formatDate,
  formatRange,
  getTodayLocal,
  slotLabel,
} from './format.js';

describe('format helpers', () => {
  it('maps slot ids to friendly labels', () => {
    expect(slotLabel('before_breakfast')).toBe('Before Breakfast');
    expect(slotLabel('after_dinner')).toBe('After Dinner');
    expect(slotLabel('unknown')).toBe('unknown');
  });

  it('formats date-only strings without timezone drift', () => {
    expect(formatDate('2026-03-15')).toBe('15 Mar 2026');
    expect(formatDate('2026-03-15', { weekday: true })).toBe('Sun, 15 Mar 2026');
  });

  it('formats ranges and single days', () => {
    expect(formatRange('2026-03-15', '2026-03-15')).toBe('15 Mar 2026');
    expect(formatRange('2026-03-01', '2026-03-15')).toBe('1 Mar 2026 – 15 Mar 2026');
  });

  it('always shows averages with one decimal place', () => {
    expect(formatAverage(125.5)).toBe('125.5');
    expect(formatAverage(120)).toBe('120.0');
    expect(formatAverage(null)).toBe('—');
  });

  it('formats the local date as YYYY-MM-DD', () => {
    expect(getTodayLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
