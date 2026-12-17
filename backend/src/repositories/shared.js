import mongoose from 'mongoose';
import { invalid } from '../utils/httpError.js';

export const recentFirst = { createdAt: -1, _id: -1 };
export const generalWorkshop = 'general';

export function workshopFilter(workshop) {
  if (workshop !== generalWorkshop && workshop !== null && (typeof workshop !== 'string' || !/^[0-9a-f]{24}$/.test(workshop))) {
    throw new Error('Falta el alcance del taller.');
  }
  return { workshop };
}

export function transaction(work) {
  return mongoose.connection.transaction(work);
}

export async function paginate(model, filter, { page, limit }, populate = []) {
  const [items, total] = await Promise.all([
    model.find(filter).sort(recentFirst).skip((page - 1) * limit).limit(limit)
      .populate(populate).lean(),
    model.countDocuments(filter),
  ]);
  return { data: items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export function editableFields(values) {
  const $set = {};
  const $unset = {};
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) $unset[key] = 1;
    else $set[key] = value;
  }
  return { $set, $unset };
}

export function lockDocument(model, filter, session) {
  return model.findOneAndUpdate(filter, { $inc: { revision: 1 } }, {
    session,
    timestamps: false,
    new: true,
  }).lean();
}

export function dateFilter({ from, to }) {
  if (from && to && from >= to) throw invalid('to', 'La fecha final debe ser posterior a la inicial.');
  if (!from && !to) return {};
  return { createdAt: { ...(from && { $gte: from }), ...(to && { $lt: to }) } };
}

export function definedFields(values) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
}
