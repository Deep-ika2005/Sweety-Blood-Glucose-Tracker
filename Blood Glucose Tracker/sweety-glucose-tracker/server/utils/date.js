const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * True when `value` is a real calendar date formatted as YYYY-MM-DD.
 * Rejects impossible dates such as 2026-02-30 or 2026-13-01.
 */
export function isValidDateString(value) {
  if (typeof value !== 'string') return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Today's date on the server's local clock as YYYY-MM-DD. */
export function todayLocalString(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Month-to-date range: 1st of the month through the selected date (inclusive). */
export function getMonthToDateRange(dateStr) {
  return { from: `${dateStr.slice(0, 7)}-01`, to: dateStr };
}

/**
 * Full previous calendar month relative to the month of `dateStr`.
 * Handles January -> December of the previous year and leap years.
 */
export function getPreviousMonthRange(dateStr) {
  const year = Number(dateStr.slice(0, 4));
  const month = Number(dateStr.slice(5, 7));

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;

  // Day 0 of the following month is the last day of the previous month.
  const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();

  const mm = String(prevMonth).padStart(2, '0');
  const dd = String(lastDay).padStart(2, '0');
  return { from: `${prevYear}-${mm}-01`, to: `${prevYear}-${mm}-${dd}` };
}
