import pool from '../config/db.js';
import {
  isValidDateString,
  todayLocalString,
  getMonthToDateRange,
  getPreviousMonthRange,
} from '../utils/date.js';
import { serializeReading } from '../utils/validation.js';

const SLOT_ORDER_SQL = `
  CASE slot
    WHEN 'before_breakfast' THEN 1
    WHEN 'after_breakfast'  THEN 2
    WHEN 'before_dinner'    THEN 3
    WHEN 'after_dinner'     THEN 4
    ELSE 5
  END`;

/**
 * Reads the optional ?date= query parameter (defaults to today).
 * Returns { date } or { error }.
 */
function resolveDateParam(req) {
  const raw = req.query.date;
  if (raw === undefined || raw === '') {
    return { date: todayLocalString() };
  }
  if (!isValidDateString(raw)) {
    return { error: "Query parameter 'date' must be a valid date in YYYY-MM-DD format" };
  }
  return { date: raw };
}

/**
 * Aggregate statistics over an inclusive date range for ONE user.
 * AVERAGE is rounded to one decimal place in SQL. When the range is empty,
 * highest/lowest/average are null and total is 0.
 */
async function getSummary(userId, from, to) {
  const result = await pool.query(
    `SELECT MAX(value)                        AS highest,
            MIN(value)                        AS lowest,
            ROUND(AVG(value)::numeric, 1)     AS average,
            COUNT(*)::int                     AS total
       FROM readings
      WHERE user_id = $1
        AND reading_date BETWEEN $2 AND $3`,
    [userId, from, to],
  );

  const row = result.rows[0];
  const total = Number(row.total);
  return {
    highest: row.highest === null ? null : Number(row.highest),
    lowest: row.lowest === null ? null : Number(row.lowest),
    average: row.average === null ? null : Number(row.average),
    total,
  };
}

/**
 * GET /api/reports/daily?date=YYYY-MM-DD
 * Statistics plus the individual readings (with slots) for one day.
 */
export async function dailyReport(req, res, next) {
  try {
    const { date, error } = resolveDateParam(req);
    if (error) return res.status(400).json({ error });

    const userId = req.user.id;
    const [summary, readingsResult] = await Promise.all([
      getSummary(userId, date, date),
      pool.query(
        `SELECT id, reading_date, slot, value, created_at
           FROM readings
          WHERE user_id = $1 AND reading_date = $2
          ORDER BY ${SLOT_ORDER_SQL}`,
        [userId, date],
      ),
    ]);

    return res.json({
      report: {
        type: 'daily',
        date,
        from: date,
        to: date,
        ...summary,
        readings: readingsResult.rows.map(serializeReading),
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/reports/month-to-date?date=YYYY-MM-DD
 * Statistics from the 1st of the selected date's month through that date.
 */
export async function monthToDateReport(req, res, next) {
  try {
    const { date, error } = resolveDateParam(req);
    if (error) return res.status(400).json({ error });

    const { from, to } = getMonthToDateRange(date);
    const summary = await getSummary(req.user.id, from, to);

    return res.json({
      report: {
        type: 'month_to_date',
        date,
        from,
        to,
        ...summary,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/reports/previous-month?date=YYYY-MM-DD
 * Statistics for the entire calendar month before the selected date's month.
 */
export async function previousMonthReport(req, res, next) {
  try {
    const { date, error } = resolveDateParam(req);
    if (error) return res.status(400).json({ error });

    const { from, to } = getPreviousMonthRange(date);
    const summary = await getSummary(req.user.id, from, to);

    return res.json({
      report: {
        type: 'previous_month',
        date,
        from,
        to,
        ...summary,
      },
    });
  } catch (err) {
    return next(err);
  }
}
