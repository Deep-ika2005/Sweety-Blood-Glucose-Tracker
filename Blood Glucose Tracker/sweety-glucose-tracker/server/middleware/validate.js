import { validationResult } from 'express-validator';

/**
 * Converts express-validator errors into the API's standard 400 shape:
 *   { error: "first message", errors: [{ field, message }] }
 */
export function handleValidationErrors(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));

  return res.status(400).json({ error: errors[0].message, errors });
}

export default handleValidationErrors;
