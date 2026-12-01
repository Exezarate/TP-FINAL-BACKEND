import { Product } from '../models/Product.js';
import { StockMovement } from '../models/StockMovement.js';
import { dateFilter, definedFields, paginate } from './shared.js';

const refs = [
  { path: 'product', select: 'name sku' },
  { path: 'repairOrder', select: 'orderNumber status' },
  { path: 'user', select: 'name' },
];

export function listMovements(query) {
  const { product, type, repairOrder } = query;
  return paginate(StockMovement, {
    ...definedFields({ product, type, repairOrder }),
    ...dateFilter(query),
  }, query, refs);
}

export function findMovement(id) {
  return StockMovement.findById(id).populate(refs).lean();
}

export function findMovementByKey(user, idempotencyKey, session) {
  return StockMovement.findOne({ user, idempotencyKey }).session(session ?? null).lean();
}

export function updateProductStock(id, previousStock, newStock, session) {
  return Product.updateOne(
    { _id: id, stock: previousStock }, { $set: { stock: newStock } }, { session },
  );
}

export async function createMovement(data, session) {
  const [movement] = await StockMovement.create([data], { session });
  return movement;
}
