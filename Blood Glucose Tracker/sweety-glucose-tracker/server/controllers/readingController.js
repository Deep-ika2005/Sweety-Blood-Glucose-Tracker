import pool from '../config/db.js';
import { MAX_READINGS_PER_DAY } from '../constants/readings.js';
import { isValidDateString } from '../utils/date.js';
import {
  sendValidationError,
  validateReadingPayload,
  serializeReading,
} from '../utils/validation.js';

// Display order of the four daily slots
const SLOT_ORDER_SQL = `
  CASE slot
    WHEN 'before_breakfast' THEN 1
    WHEN 'after_breakfast'  THEN 2
    WHEN 'before_dinner'    THEN 3
    WHEN 'after_dinner'     THEN 4
    ELSE 5
  END`;

const READING_COLUMNS = 'id, reading_date, slot, value, created_at';

/** Parse a positive integer route parameter. Returns null when invalid. */
function parseId(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * GET /api/readings
 * Lists the signed-in user's readings (newest date first, slots in daily
 * order). Optional filters: ?date=YYYY-MM-DD or ?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export async function listReadings(req, res, next) {
  try {
    const { date, from, to } = req.query;
    const errors = [];

    if (date !== undefined && !isValidDateString(date)) {
      errors.push({ field: 'date', message: "Query parameter 'date' must be a valid date in YYYY-MM-DD format" });
    }
    if (from !== undefined && !isValidDateString(from)) {
      errors.push({ field: 'from', message: "Query parameter 'from' must be a valid date in YYYY-MM-DD format" });
    }
    if (to !== undefined && !isValidDateString(to)) {
      errors.push({ field: 'to', message: "Query parameter 'to' must be a valid date in YYYY-MM-DD format" });
    }
    if (from !== undefined && to !== undefined && isValidDateString(from) && isValidDateString(to) && from > to) {
      errors.push({ field: 'from', message: "'from' must be on or before 'to'" });
    }
    if (errors.length > 0) return sendValidationError(res, errors);

    const conditions = ['user_id = $1'];
    const params = [req.user.id];

    if (date !== undefined) {
      params.push(date);
      conditions.push(`reading_date = $${params.length}`);
    }
    if (from !== undefined) {
      params.push(from);
      conditions.push(`reading_date >= $${params.length}`);
    }
    if (to !== undefined) {
      params.push(to);
      conditions.push(`reading_date <= $${params.length}`);
    }

    const result = await pool.query(
      `SELECT ${READING_COLUMNS}
         FROM readings
        WHERE ${conditions.join(' AND ')}
        ORDER BY reading_date DESC, ${SLOT_ORDER_SQL}`,
      params,
    );

    return res.json({ readings: result.rows.map(serializeReading) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/readings
 * Adds a reading for the signed-in user after enforcing every business rule:
 * valid date (not in the future), valid slot, integer value 40-600, no
 * duplicate slot on the same day, and at most four readings per day.
 */
export async function createReading(req, res, next) {
  try {
    const { errors, values } = validateReadingPayload(req.body);
    if (errors.length > 0) return sendValidationError(res, errors);

    const { reading_date: readingDate, slot, value } = values;
    const userId = req.user.id;

    const duplicate = await pool.query(
      'SELECT id FROM readings WHERE user_id = $1 AND reading_date = $2 AND slot = $3',
      [userId, readingDate, slot],
    );
    if (duplicate.rowCount > 0) {
      return res.status(409).json({
        error: 'You already have a reading for this slot on this date. Edit the existing reading instead.',
      });
    }

    const countResult = await pool.query(
      'SELECT COUNT(*)::int AS count FROM readings WHERE user_id = $1 AND reading_date = $2',
      [userId, readingDate],
    );
    if (countResult.rows[0].count >= MAX_READINGS_PER_DAY) {
      return res.status(409).json({
        error: `You can record a maximum of ${MAX_READINGS_PER_DAY} readings per day.`,
      });
    }

    let inserted;
    try {
      inserted = await pool.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4)
         RETURNING ${READING_COLUMNS}`,
        [userId, readingDate, slot, value],
      );
    } catch (err) {
      // Unique constraint protects against two simultaneous inserts.
      if (err.code === '23505') {
        return res.status(409).json({
          error: 'You already have a reading for this slot on this date. Edit the existing reading instead.',
        });
      }
      throw err;
    }

    return res.status(201).json({ reading: serializeReading(inserted.rows[0]) });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/readings/:id
 * Updates one of the signed-in user's readings. Another user's reading id
 * behaves exactly like a missing one (404) so ids cannot be probed.
 */
export async function updateReading(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: 'Reading id must be a positive whole number' });
    }

    const userId = req.user.id;
    const existing = await pool.query(
      `SELECT ${READING_COLUMNS} FROM readings WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Reading not found' });
    }
    const current = existing.rows[0];

    const { errors, values } = validateReadingPayload(req.body);
    if (errors.length > 0) return sendValidationError(res, errors);

    const { reading_date: readingDate, slot, value } = values;
    const keyChanged = readingDate !== current.reading_date || slot !== current.slot;

    if (keyChanged) {
      // Would it collide with another reading in the same slot?
      const duplicate = await pool.query(
        `SELECT id FROM readings
          WHERE user_id = $1 AND reading_date = $2 AND slot = $3 AND id <> $4`,
        [userId, readingDate, slot, id],
      );
      if (duplicate.rowCount > 0) {
        return res.status(409).json({
          error: 'You already have a reading for this slot on this date. Edit the existing reading instead.',
        });
      }

      // Moving a reading to another day must respect the four-per-day limit.
      if (readingDate !== current.reading_date) {
        const countResult = await pool.query(
          'SELECT COUNT(*)::int AS count FROM readings WHERE user_id = $1 AND reading_date = $2 AND id <> $3',
          [userId, readingDate, id],
        );
        if (countResult.rows[0].count >= MAX_READINGS_PER_DAY) {
          return res.status(409).json({
            error: `You can record a maximum of ${MAX_READINGS_PER_DAY} readings per day.`,
          });
        }
      }
    }

    const updated = await pool.query(
      `UPDATE readings
          SET reading_date = $1, slot = $2, value = $3
        WHERE id = $4 AND user_id = $5
        RETURNING ${READING_COLUMNS}`,
      [readingDate, slot, value, id, userId],
    );

    return res.json({ reading: serializeReading(updated.rows[0]) });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'You already have a reading for this slot on this date. Edit the existing reading instead.',
      });
    }
    return next(err);
  }
}

/**
 * DELETE /api/readings/:id
 * Deletes one of the signed-in user's readings.
 */
export async function deleteReading(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: 'Reading id must be a positive whole number' });
    }

    const deleted = await pool.query(
      'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, req.user.id],
    );
    if (deleted.rowCount === 0) {
      return res.status(404).json({ error: 'Reading not found' });
    }

    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
}
