import { lockCatalog } from '../repositories/catalogRepository.js';
import * as repairs from '../repositories/repairRepository.js';
import { transaction } from '../repositories/shared.js';
import { conflict, invalid, notFound } from '../utils/httpError.js';

const transitions = {
  RECEIVED: ['IN_DIAGNOSIS', 'CANCELLED'],
  IN_DIAGNOSIS: ['QUOTE_PENDING', 'CANCELLED'],
  QUOTE_PENDING: ['IN_REPAIR', 'CANCELLED'],
  IN_REPAIR: ['REPAIR_COMPLETED', 'CANCELLED'],
  REPAIR_COMPLETED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const listRepairs = repairs.listRepairs;

export async function getRepair(id) {
  const repair = await repairs.findRepair(id);
  if (!repair) throw notFound('la orden');
  return repair;
}

export async function getRepairHistory(id) {
  const history = await repairs.findHistory(id);
  if (!history) throw notFound('la orden');
  return history;
}

async function ensureCategory(id, session) {
  if (!await lockCatalog('categories', id, session)) {
    throw invalid('categoryId', 'La categoría seleccionada ya no existe.');
  }
}

function checkCosts(status, fields) {
  if (['IN_REPAIR', 'REPAIR_COMPLETED', 'DELIVERED'].includes(status) && fields.estimatedCost == null) {
    throw invalid('estimatedCost', 'Registrá el presupuesto para iniciar o continuar la reparación.');
  }
  if (['REPAIR_COMPLETED', 'DELIVERED'].includes(status) && fields.finalCost == null) {
    throw invalid('finalCost', 'Registrá el costo final para finalizar la reparación.');
  }
}

export function createRepair({ customerId, deviceId, categoryId, ...fields }, user) {
  return transaction(async (session) => {
    // Lock the device before its owner, as in an ownership edit.
    const device = await lockCatalog('devices', deviceId, session);
    if (!device || String(device.customer) !== customerId) {
      throw invalid('deviceId', 'Seleccioná un dispositivo que pertenezca al cliente.');
    }
    if (!await lockCatalog('customers', customerId, session)) {
      throw invalid('customerId', 'El cliente seleccionado ya no existe.');
    }
    await ensureCategory(categoryId, session);
    const orderNumber = await repairs.nextOrderNumber(session);
    return repairs.createRepair({
      ...fields,
      orderNumber,
      customer: customerId,
      device: deviceId,
      category: categoryId,
      status: 'RECEIVED',
      createdBy: user,
      statusHistory: [{ changedAt: new Date(), from: null, to: 'RECEIVED', changedBy: user }],
    }, session);
  });
}

export function updateRepair(id, { categoryId, ...fields }) {
  return transaction(async (session) => {
    const order = await repairs.lockRepair(id, session);
    if (!order) throw notFound('la orden');
    if (transitions[order.status].length === 0) {
      throw conflict('TERMINAL_REPAIR', 'Las órdenes entregadas o canceladas quedan disponibles para consulta.');
    }
    checkCosts(order.status, fields);
    await ensureCategory(categoryId, session);
    return repairs.updateRepair(id, { ...fields, category: categoryId }, session);
  });
}

export function changeRepairStatus(id, { expectedStatus, status, reason }, user) {
  return transaction(async (session) => {
    const order = await repairs.lockRepair(id, session);
    if (!order) throw notFound('la orden');
    if (order.status !== expectedStatus) {
      throw conflict('STALE_STATUS', 'La orden cambió de estado. Actualizá sus datos y volvé a intentar.');
    }
    if (!transitions[order.status].includes(status)) {
      throw conflict('INVALID_TRANSITION', 'El estado actual de la orden no admite ese cambio.');
    }
    if (status === 'CANCELLED' && !reason) throw invalid('reason', 'Ingresá el motivo de cancelación.');
    checkCosts(status, order);
    return repairs.appendStatus(id, { changedAt: new Date(), from: order.status, to: status, changedBy: user, reason }, session);
  });
}
