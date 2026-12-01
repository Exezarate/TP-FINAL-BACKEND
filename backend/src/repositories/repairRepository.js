import { Counter } from '../models/Counter.js';
import { RepairOrder } from '../models/RepairOrder.js';
import { dateFilter, definedFields, editableFields, lockDocument, paginate } from './shared.js';

const detailRefs = [
  { path: 'customer', select: 'name phone email' },
  { path: 'device', select: 'type brand model serialNumber' },
  { path: 'category', select: 'name' },
  { path: 'createdBy', select: 'name' },
];

export function listRepairs(query) {
  const { orderNumber, status, customer, device } = query;
  return paginate(RepairOrder, {
    ...definedFields({ orderNumber, status, customer, device }),
    ...dateFilter(query),
  }, query, detailRefs);
}

export function findRepair(id) {
  return RepairOrder.findById(id).populate(detailRefs).lean();
}

export async function findHistory(id) {
  const repair = await RepairOrder.findById(id).select('+statusHistory')
    .populate('statusHistory.changedBy', 'name').lean();
  return repair?.statusHistory;
}

export async function nextOrderNumber(session) {
  const counter = await Counter.findByIdAndUpdate('repairOrder', { $inc: { sequence: 1 } }, {
    session,
    new: true,
  }).lean();
  return `TP-${String(counter.sequence).padStart(6, '0')}`;
}

export async function createRepair(data, session) {
  const [repair] = await RepairOrder.create([data], { session });
  return repair;
}

export function lockRepair(id, session, status) {
  return lockDocument(RepairOrder, { _id: id, ...(status && { status }) }, session);
}

export function updateRepair(id, data, session) {
  return RepairOrder.findByIdAndUpdate(id, editableFields(data), {
    session, new: true, runValidators: true,
  }).lean();
}

export function appendStatus(id, event, session) {
  return RepairOrder.findByIdAndUpdate(id, {
    $set: { status: event.to },
    $push: { statusHistory: event },
  }, { session, new: true, runValidators: true }).lean();
}
