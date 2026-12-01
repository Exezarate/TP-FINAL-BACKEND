import { Category } from '../models/Category.js';
import { Customer } from '../models/Customer.js';
import { Device } from '../models/Device.js';
import { Product } from '../models/Product.js';
import { RepairOrder } from '../models/RepairOrder.js';
import { StockMovement } from '../models/StockMovement.js';
import { literalSearch } from '../utils/normalize.js';
import { definedFields, editableFields, lockDocument, paginate } from './shared.js';

const collections = {
  customers: { model: Customer, references: [[Device, 'customer'], [RepairOrder, 'customer']] },
  devices: {
    model: Device,
    populate: [{ path: 'customer', select: 'name' }],
    references: [[RepairOrder, 'device']],
  },
  categories: {
    model: Category,
    references: [[Product, 'category'], [RepairOrder, 'category']],
  },
  products: {
    model: Product,
    populate: [{ path: 'category', select: 'name' }],
    references: [[StockMovement, 'product']],
  },
};

export const lowStockFilter = { $expr: { $lte: ['$stock', '$minimumStock'] } };

export function listCatalog(resource, query) {
  const { model, populate } = collections[resource];
  const filter = definedFields({ customer: query.customer, category: query.category });
  const fields = {
    customers: ['name', 'phone', 'email'],
    devices: ['brand', 'model', 'serialNumber'],
    categories: ['name'],
    products: ['name', 'sku'],
  };

  if (query.q) {
    const search = literalSearch(query.q);
    filter.$or = fields[resource].map((field) => ({ [field]: search }));
  }
  if (query.stock === 'low') Object.assign(filter, lowStockFilter);
  if (query.stock === 'out') filter.stock = 0;
  if (query.stock === 'ok') filter.$expr = { $gt: ['$stock', '$minimumStock'] };
  return paginate(model, filter, query, populate);
}

export function findCatalog(resource, id) {
  const { model, populate = [] } = collections[resource];
  return model.findById(id).populate(populate).lean();
}

export function lockCatalog(resource, id, session) {
  return lockDocument(collections[resource].model, { _id: id }, session);
}

export async function createCatalog(resource, data, session) {
  const [record] = await collections[resource].model.create([data], { session });
  return record;
}

export function updateCatalog(resource, id, data, session) {
  return collections[resource].model.findByIdAndUpdate(
    id, editableFields(data), { session, new: true, runValidators: true },
  ).lean();
}

export async function hasCatalogReferences(resource, id, session) {
  for (const [model, foreignKey] of collections[resource].references) {
    if (await model.exists({ [foreignKey]: id }).session(session)) return true;
  }
  return false;
}

export function deleteCatalog(resource, id, session) {
  return collections[resource].model.deleteOne({ _id: id }, { session });
}

export function countCompletedRepairs(customer) {
  return RepairOrder.countDocuments({ customer, status: { $in: ['REPAIR_COMPLETED', 'DELIVERED'] } });
}
