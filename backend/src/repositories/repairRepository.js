import { Counter } from '../models/Counter.js';
import { RepairOrder } from '../models/RepairOrder.js';
import { dateFilter, definedFields, editableFields, lockDocument, paginate, workshopFilter } from './shared.js';

const detailRefs = [
  { path: 'customer', select: 'name phone email' },
  { path: 'device', select: 'type brand model serialNumber' },
  { path: 'category', select: 'name' },
  { path: 'createdBy', select: 'name' },
];

export function listRepairs(workshop, query) {
  const { orderNumber, status, customer, device } = query;
  return paginate(RepairOrder, {
    ...workshopFilter(workshop),
    ...definedFields({ orderNumber, status, customer, device }),
    ...dateFilter(query),
  }, query, detailRefs);
}

export function findRepair(workshop, id) {
  return RepairOrder.findOne({ _id: id, ...workshopFilter(workshop) }).populate(detailRefs).lean();
}

export async function findHistory(workshop, id) {
  const repair = await RepairOrder.findOne({ _id: id, ...workshopFilter(workshop) }).select('+statusHistory')
    .populate('statusHistory.changedBy', 'name').lean();
  return repair?.statusHistory;
}

function orderCounterId(workshop) {
  const scope = workshopFilter(workshop);
  return scope.workshop === null ? 'repairOrder' : `repairOrder:${scope.workshop}`;
}

export function ensureOrderCounter(workshop, session) {
  return Counter.updateOne(
    { _id: orderCounterId(workshop) },
    { $setOnInsert: { sequence: 0 } },
    { upsert: true, session },
  );
}

export async function nextOrderNumber(workshop, session) {
  const counter = await Counter.findByIdAndUpdate(orderCounterId(workshop), { $inc: { sequence: 1 } }, {
    session,
    new: true,
  }).lean();
  return `TP-${String(counter.sequence).padStart(6, '0')}`;
}

export async function createRepair(workshop, data, session) {
  const [repair] = await RepairOrder.create([{ ...data, ...workshopFilter(workshop) }], { session });
  return repair;
}

export function lockRepair(workshop, id, session, status) {
  return lockDocument(RepairOrder, { _id: id, ...workshopFilter(workshop), ...(status && { status }) }, session);
}

export function updateRepair(workshop, id, data, session) {
  return RepairOrder.findOneAndUpdate({ _id: id, ...workshopFilter(workshop) }, editableFields(data), {
    session, new: true, runValidators: true,
  }).lean();
}

export function appendStatus(workshop, id, event, session) {
  return RepairOrder.findOneAndUpdate({ _id: id, ...workshopFilter(workshop) }, {
    $set: { status: event.to },
    $push: { statusHistory: event },
  }, { session, new: true, runValidators: true }).lean();
}
