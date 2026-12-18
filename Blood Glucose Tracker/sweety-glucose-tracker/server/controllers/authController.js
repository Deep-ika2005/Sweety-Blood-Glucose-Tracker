import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

const BCRYPT_ROUNDS = 10;

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, created_at: row.created_at };
}

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

/**
 * POST /api/auth/register
 * Creates an account, stores a bcrypt hash (never the plain password) and
 * returns a JWT so the user is signed in right away.
 */
export async function register(req, res, next) {
  try {
    const name = req.body.name.trim().replace(/\s+/g, ' ');
    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rowCount > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    let result;
    try {
      result = await pool.query(
        `INSERT INTO users (name, email, password)
         VALUES ($1, $2, $3)
         RETURNING id, name, email, created_at`,
        [name, email, passwordHash],
      );
    } catch (err) {
      // Handles the race where two registrations use the same email at once.
      if (err.code === '23505') {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }
      throw err;
    }

    const user = publicUser(result.rows[0]);
    return res.status(201).json({ token: signToken(user.id), user });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login
 * Returns the same generic error for unknown email and wrong password so the
 * endpoint cannot be used to discover registered accounts.
 */
export async function login(req, res, next) {
  try {
    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    const result = await pool.query(
      'SELECT id, name, email, password, created_at FROM users WHERE email = $1',
      [email],
    );

    const invalid = () =>
      res.status(401).json({ error: 'Invalid email or password' });

    if (result.rowCount === 0) return invalid();

    const row = result.rows[0];
    const matches = await bcrypt.compare(password, row.password);
    if (!matches) return invalid();

    const user = publicUser(row);
    return res.json({ token: signToken(user.id), user });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me
 * Lets the React client restore the signed-in user from a stored token.
 */
export async function me(req, res, next) {
  try {
    const result = await pool.query(
      'SELECT id, name, email, created_at FROM users WHERE id = $1',
      [req.user.id],
    );
    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'Account no longer exists' });
    }
    return res.json({ user: publicUser(result.rows[0]) });
  } catch (err) {
    return next(err);
  }
}
