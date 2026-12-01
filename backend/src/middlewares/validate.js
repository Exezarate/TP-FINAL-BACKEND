import { HttpError } from '../utils/httpError.js';
import { parseId, validate } from '../validators/fields.js';

export const validateBody = (fields) => (req, _res, next) => {
  req.input = validate(req.body, fields);
  next();
};

export const validateQuery = (fields) => (req, _res, next) => {
  req.filters = validate(req.query, fields);
  next();
};

export function validateId(req, _res, next) {
  req.resourceId = parseId(req.params.id);
  next();
}

export function requireIdempotency(req, _res, next) {
  const key = req.get('Idempotency-Key');
  if (!key || !/^[a-zA-Z0-9_-]{16,128}$/.test(key)) {
    throw new HttpError(400, 'INVALID_IDEMPOTENCY_KEY', 'Falta una clave de reintento válida.');
  }
  req.idempotencyKey = key;
  next();
}
