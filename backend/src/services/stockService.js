import { lockCatalog } from '../repositories/catalogRepository.js';
import { findRepair, lockRepair } from '../repositories/repairRepository.js';
import { transaction } from '../repositories/shared.js';
import * as movements from '../repositories/stockRepository.js';
import { conflict, invalid, notFound } from '../utils/httpError.js';

export const listMovements = movements.listMovements;

export async function getMovement(workshop, id) {
  const movement = await movements.findMovement(workshop, id);
  if (!movement) throw notFound('el movimiento');
  return movement;
}

function matchRequest(record, input) {
  if (String(record.product) !== input.productId || record.type !== input.type ||
      record.quantity !== input.quantity || record.reason !== input.reason ||
      String(record.repairOrder ?? '') !== (input.repairOrderId ?? '')) {
    throw conflict('IDEMPOTENCY_CONFLICT', 'La clave de reintento ya corresponde a otro movimiento.');
  }
  return { record, replayed: true };
}

function calculateStock({ type, quantity }, previousStock) {
  if (type !== 'ADJUSTMENT' && quantity === 0) {
    throw invalid('quantity', 'Las entradas y salidas requieren al menos una unidad.');
  }
  const newStock = type === 'ADJUSTMENT'
    ? quantity
    : previousStock + (type === 'ENTRY' ? quantity : -quantity);
  if (newStock < 0) throw conflict('INSUFFICIENT_STOCK', 'El producto no tiene suficientes unidades disponibles.');
  if (!Number.isSafeInteger(newStock)) throw invalid('quantity', 'La cantidad excede el rango de stock.');
  if (newStock === previousStock) throw invalid('quantity', 'El ajuste debe cambiar la cantidad disponible.');
  return newStock;
}

export async function registerMovement(workshop, input, user, idempotencyKey) {
  try {
    return await transaction(async (session) => {
      const existing = await movements.findMovementByKey(workshop, user, idempotencyKey, session);
      if (existing) return matchRequest(existing, input);

      if (input.repairOrderId && !await lockRepair(workshop, input.repairOrderId, session, 'IN_REPAIR')) {
        if (!await findRepair(workshop, input.repairOrderId).session(session)) throw notFound('la orden');
        throw conflict('REPAIR_NOT_IN_PROGRESS', 'Los repuestos se registran mientras la orden está en reparación.');
      }

      const product = await lockCatalog(workshop, 'products', input.productId, session);
      if (!product) throw invalid('productId', 'El producto seleccionado ya no existe.');
      const previousStock = product.stock;
      const newStock = calculateStock(input, previousStock);
      const update = await movements.updateProductStock(workshop, input.productId, previousStock, newStock, session);
      if (update.matchedCount !== 1) throw conflict('STOCK_CHANGED', 'El stock cambió durante la operación. Volvé a intentar.');
      const record = await movements.createMovement(workshop, {
        product: input.productId,
        type: input.type,
        quantity: input.quantity,
        previousStock,
        newStock,
        reason: input.reason,
        repairOrder: input.repairOrderId,
        user,
        idempotencyKey,
      }, session);
      return { record, replayed: false };
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await movements.findMovementByKey(workshop, user, idempotencyKey);
    if (!existing) throw error;
    return matchRequest(existing, input);
  }
}
