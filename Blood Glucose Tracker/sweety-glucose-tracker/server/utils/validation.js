import {
  SLOTS,
  SLOT_LABELS,
  MIN_VALUE,
  MAX_VALUE,
} from '../constants/readings.js';
import { isValidDateString, todayLocalString } from './date.js';

/** Send a 400 response with a top-level message plus per-field errors. */
export function sendValidationError(res, errors) {
  return res.status(400).json({
    error: errors[0].message,
    errors,
  });
}

/**
 * Parse a glucose value. Only whole numbers (JSON numbers or plain digit
 * strings such as "120") are accepted; 75.5, "abc", null, "" are rejected.
 * Returns an integer or null when invalid.
 */
export function parseGlucoseValue(raw) {
  if (typeof raw === 'number') {
    return Number.isInteger(raw) ? raw : null;
  }
  if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) {
    return Number.parseInt(raw.trim(), 10);
  }
  return null;
}

/**
 * Validate a reading payload ({ reading_date, slot, value }).
 * Returns { values, errors } where values are normalised for SQL.
 */
export function validateReadingPayload(body, { today = todayLocalString() } = {}) {
  const errors = [];
  const source = body ?? {};

  // --- Date ---------------------------------------------------------------
  const rawDate = source.reading_date ?? source.date;
  if (rawDate === undefined || rawDate === null || rawDate === '') {
    errors.push({ field: 'reading_date', message: 'Reading date is required' });
  } else if (!isValidDateString(rawDate)) {
    errors.push({
      field: 'reading_date',
      message: 'Reading date must be a valid date in YYYY-MM-DD format',
    });
  } else if (rawDate > today) {
    errors.push({
      field: 'reading_date',
      message: 'Reading date cannot be in the future',
    });
  }

  // --- Slot ---------------------------------------------------------------
  const slot = typeof source.slot === 'string' ? source.slot.trim() : '';
  if (!slot) {
    errors.push({ field: 'slot', message: 'Time slot is required' });
  } else if (!SLOTS.includes(slot)) {
    const allowed = SLOTS.map((s) => `${s} (${SLOT_LABELS[s]})`).join(', ');
    errors.push({
      field: 'slot',
      message: `Time slot must be one of: ${allowed}`,
    });
  }

  // --- Value --------------------------------------------------------------
  const rawValue = source.value;
  let value = null;
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    errors.push({ field: 'value', message: 'Glucose value is required' });
  } else {
    value = parseGlucoseValue(rawValue);
    if (value === null) {
      errors.push({
        field: 'value',
        message: 'Glucose value must be a whole number',
      });
    } else if (value < MIN_VALUE || value > MAX_VALUE) {
      errors.push({
        field: 'value',
        message: `Glucose value must be between ${MIN_VALUE} and ${MAX_VALUE} mg/dL`,
      });
    }
  }

  return {
    errors,
    values: { reading_date: rawDate, slot, value },
  };
}

/** Normalise a reading row for API responses. */
export function serializeReading(row) {
  return {
    id: row.id,
    reading_date: row.reading_date,
    slot: row.slot,
    value: row.value,
    created_at: row.created_at,
  };
}
