import { Types } from 'mongoose';

const internalFields = new Set([
  '__v', 'revision', 'nameKey', 'statusHistory', 'password', 'verificationTokenHash',
  'verificationTokenExpires', 'idempotencyKey', 'workshop',
]);

export function present(value) {
  if (value == null || typeof value !== 'object' || value instanceof Date) return value;
  if (value instanceof Types.ObjectId || value instanceof Types.Decimal128) {
    return value.toString();
  }
  if (Array.isArray(value)) return value.map(present);

  const record = typeof value.toObject === 'function' ? value.toObject() : value;
  return Object.fromEntries(Object.entries(record)
    .filter(([key]) => !internalFields.has(key))
    .map(([key, item]) => [key === '_id' ? 'id' : key, present(item)]));
}
