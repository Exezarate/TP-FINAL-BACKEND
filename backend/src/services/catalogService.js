import * as catalog from '../repositories/catalogRepository.js';
import { transaction } from '../repositories/shared.js';
import { conflict, invalid, notFound } from '../utils/httpError.js';
import { normalizeName } from '../utils/normalize.js';

const labels = {
  customers: 'el cliente',
  devices: 'el dispositivo',
  categories: 'la categoría',
  products: 'el producto',
};

export const listCatalog = catalog.listCatalog;

export async function getCatalog(workshop, resource, id) {
  const record = await catalog.findCatalog(workshop, resource, id);
  if (!record) throw notFound(labels[resource]);
  if (resource === 'customers') {
    record.repairCount = await catalog.countCompletedRepairs(workshop, id);
  }
  return record;
}

async function prepareData(workshop, resource, input, session, current) {
  if (resource === 'customers' && !input.phone && !input.email) {
    throw invalid('phone', 'Cargá un teléfono o un correo electrónico de contacto.');
  }
  if (resource === 'devices') {
    const { customerId, ...fields } = input;
    if (current && String(current.customer) !== customerId &&
        await catalog.hasCatalogReferences(workshop, resource, current._id, session)) {
      throw conflict('DEVICE_HAS_REPAIRS', 'El titular del dispositivo queda fijo después de registrar una orden.');
    }
    if (!await catalog.lockCatalog(workshop, 'customers', customerId, session)) {
      throw invalid('customerId', 'El cliente seleccionado ya no existe.');
    }
    return { ...fields, customer: customerId };
  }
  if (resource === 'products') {
    const { categoryId, ...fields } = input;
    if (!await catalog.lockCatalog(workshop, 'categories', categoryId, session)) {
      throw invalid('categoryId', 'La categoría seleccionada ya no existe.');
    }
    return { ...fields, category: categoryId };
  }
  if (resource === 'categories') return { ...input, nameKey: normalizeName(input.name) };
  return input;
}

export function createCatalog(workshop, resource, input) {
  return transaction(async (session) => {
    const data = await prepareData(workshop, resource, input, session);
    return catalog.createCatalog(workshop, resource, data, session);
  });
}

export function updateCatalog(workshop, resource, id, input) {
  return transaction(async (session) => {
    const current = await catalog.lockCatalog(workshop, resource, id, session);
    if (!current) throw notFound(labels[resource]);
    const data = await prepareData(workshop, resource, input, session, current);
    return catalog.updateCatalog(workshop, resource, id, data, session);
  });
}

export function removeCatalog(workshop, resource, id) {
  return transaction(async (session) => {
    if (!await catalog.lockCatalog(workshop, resource, id, session)) throw notFound(labels[resource]);
    if (await catalog.hasCatalogReferences(workshop, resource, id, session)) {
      throw conflict('RESOURCE_IN_USE', 'El registro tiene datos asociados y debe conservarse.');
    }
    await catalog.deleteCatalog(workshop, resource, id, session);
  });
}
