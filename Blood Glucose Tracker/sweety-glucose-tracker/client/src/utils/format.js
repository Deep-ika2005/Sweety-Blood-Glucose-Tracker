export const SLOTS = [
  { value: 'before_breakfast', label: 'Before Breakfast' },
  { value: 'after_breakfast', label: 'After Breakfast' },
  { value: 'before_dinner', label: 'Before Dinner' },
  { value: 'after_dinner', label: 'After Dinner' },
];

export const SLOT_LABELS = Object.fromEntries(SLOTS.map((slot) => [slot.value, slot.label]));

export const MIN_GLUCOSE = 40;
export const MAX_GLUCOSE = 600;

export function slotLabel(value) {
  return SLOT_LABELS[value] || value;
}

export function getTodayLocal(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateOnly(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** "15 Dec 2026" (optionally with a weekday prefix). */
export function formatDate(dateStr, { weekday = false } = {}) {
  if (!dateStr) return '';
  const options = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };
  if (weekday) options.weekday = 'short';
  return new Intl.DateTimeFormat('en-GB', options).format(parseDateOnly(dateStr));
}

/** "Tuesday, 15 December 2026" */
export function formatLongDate(dateStr) {
  if (!dateStr) return '';
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseDateOnly(dateStr));
}

/** Inclusive date range label for reports. */
export function formatRange(from, to) {
  if (!from) return '';
  return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
}

export function formatAverage(value) {
  return value === null || value === undefined ? '—' : Number(value).toFixed(1);
}

export function formatValue(value) {
  return value === null || value === undefined ? '—' : String(value);
}
