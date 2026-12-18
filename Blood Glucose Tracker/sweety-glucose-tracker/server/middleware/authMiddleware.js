import jwt from 'jsonwebtoken';

/**
 * Verifies the `Authorization: Bearer <token>` header and attaches
 * `req.user = { id }` for downstream handlers. Every protected query is
 * scoped to this user id, which is what keeps users' data isolated.
 */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload || typeof payload !== 'object' || !Number.isInteger(payload.id)) {
      throw new Error('Malformed token payload');
    }
    req.user = { id: payload.id };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token. Please log in again.' });
  }
}

export default requireAuth;
