import { Category } from '../models/Category.js';
import { Customer } from '../models/Customer.js';
import { Device } from '../models/Device.js';
import { Product } from '../models/Product.js';
import { RepairOrder } from '../models/RepairOrder.js';
import { StockMovement } from '../models/StockMovement.js';
import { literalSearch } from '../utils/normalize.js';
import { definedFields, editableFields, lockDocument, paginate, workshopFilter } from './shared.js';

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

export function listCatalog(workshop, resource, query) {
  const { model, populate } = collections[resource];
  const filter = { ...workshopFilter(workshop), ...definedFields({ customer: query.customer, category: query.category }) };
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

export function findCatalog(workshop, resource, id) {
  const { model, populate = [] } = collections[resource];
  return model.findOne({ _id: id, ...workshopFilter(workshop) }).populate(populate).lean();
}

export function lockCatalog(workshop, resource, id, session) {
  return lockDocument(collections[resource].model, { _id: id, ...workshopFilter(workshop) }, session);
}

export async function migrateProductLabels(workshop, labels) {
  const scope = workshopFilter(workshop);
  const byPreviousSku = new Map(labels.map((label) => [label.previousSku, label]));
  const products = await Product.find({ ...scope, sku: { $in: [...byPreviousSku.keys()] } }).select('sku name').lean();

  for (const product of products) {
    const { sku, name, previousName } = byPreviousSku.get(product.sku);
    const filter = { ...scope, _id: product._id, sku: product.sku };
    if (product.name === previousName) {
      await Product.updateOne({ ...filter, name: previousName }, { $set: { name } }, { timestamps: false });
    }

    for (let suffix = 1; ; suffix++) {
      const newSku = suffix === 1 ? sku : `${sku}-${suffix}`;
      try {
        await Product.updateOne(filter, { $set: { sku: newSku } }, { timestamps: false });
        break;
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
  }
}

export async function createCatalog(workshop, resource, data, session) {
  const [record] = await collections[resource].model.create([{ ...data, ...workshopFilter(workshop) }], { session });
  return record;
}

export function updateCatalog(workshop, resource, id, data, session) {
  return collections[resource].model.findOneAndUpdate(
    { _id: id, ...workshopFilter(workshop) }, editableFields(data), { session, new: true, runValidators: true },
  ).lean();
}

export async function hasCatalogReferences(workshop, resource, id, session) {
  for (const [model, foreignKey] of collections[resource].references) {
    if (await model.exists({ [foreignKey]: id, ...workshopFilter(workshop) }).session(session)) return true;
  }
  return false;
}

export function deleteCatalog(workshop, resource, id, session) {
  return collections[resource].model.deleteOne({ _id: id, ...workshopFilter(workshop) }, { session });
}

export function countCompletedRepairs(workshop, customer) {
  return RepairOrder.countDocuments({ ...workshopFilter(workshop), customer, status: { $in: ['REPAIR_COMPLETED', 'DELIVERED'] } });
}
