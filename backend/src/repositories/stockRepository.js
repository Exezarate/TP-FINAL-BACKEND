import { Product } from '../models/Product.js';
import { StockMovement } from '../models/StockMovement.js';
import { dateFilter, definedFields, paginate, workshopFilter } from './shared.js';

const refs = [
  { path: 'product', select: 'name sku' },
  { path: 'repairOrder', select: 'orderNumber status' },
  { path: 'user', select: 'name' },
];

export function listMovements(workshop, query) {
  const { product, type, repairOrder } = query;
  return paginate(StockMovement, {
    ...workshopFilter(workshop),
    ...definedFields({ product, type, repairOrder }),
    ...dateFilter(query),
  }, query, refs);
}

export function findMovement(workshop, id) {
  return StockMovement.findOne({ _id: id, ...workshopFilter(workshop) }).populate(refs).lean();
}

export function findMovementByKey(workshop, user, idempotencyKey, session) {
  return StockMovement.findOne({ ...workshopFilter(workshop), user, idempotencyKey }).session(session ?? null).lean();
}

export function updateProductStock(workshop, id, previousStock, newStock, session) {
  return Product.updateOne(
    { _id: id, stock: previousStock, ...workshopFilter(workshop) }, { $set: { stock: newStock } }, { session },
  );
}

export async function createMovement(workshop, data, session) {
  const [movement] = await StockMovement.create([{ ...data, ...workshopFilter(workshop) }], { session });
  return movement;
}
