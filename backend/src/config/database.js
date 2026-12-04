import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { Counter } from '../models/Counter.js';
import { Customer } from '../models/Customer.js';
import { Device } from '../models/Device.js';
import { Product } from '../models/Product.js';
import { RepairOrder } from '../models/RepairOrder.js';
import { StockMovement } from '../models/StockMovement.js';
import { User } from '../models/User.js';

const legacyUniqueIndexes = [
  [Category, 'nameKey_1', { nameKey: 1 }, 'workshop_1_nameKey_1'],
  [Device, 'serialNumber_1', { serialNumber: 1 }, 'workshop_1_serialNumber_1'],
  [Product, 'sku_1', { sku: 1 }, 'workshop_1_sku_1'],
  [RepairOrder, 'orderNumber_1', { orderNumber: 1 }, 'workshop_1_orderNumber_1'],
  [StockMovement, 'user_1_idempotencyKey_1', { user: 1, idempotencyKey: 1 }, 'workshop_1_user_1_idempotencyKey_1'],
];

async function migrateWorkshopIndexes() {
  await Promise.all(legacyUniqueIndexes.map(async ([model, legacyName, key, newName]) => {
    const indexes = await model.collection.indexes();
    const legacy = indexes.find((index) => index.name === legacyName);
    if (!legacy || !legacy.unique || JSON.stringify(legacy.key) !== JSON.stringify(key)) return;
    if (!indexes.some((index) => index.name === newName && index.unique)) {
      throw new Error(`Falta el índice por taller ${newName}.`);
    }
    try {
      await model.collection.dropIndex(legacyName);
    } catch (error) {
      if (error.code !== 27) throw error;
    }
  }));
}

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const topology = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!topology.setName && topology.msg !== 'isdbgrid') {
    throw new Error('MongoDB debe admitir transacciones mediante un replica set o un clúster fragmentado.');
  }
  const models = [User, Customer, Device, Category, Product, RepairOrder, StockMovement, Counter];
  await Promise.all(models.map((model) => model.init()));
  await migrateWorkshopIndexes();
  await Counter.updateOne(
    { _id: 'repairOrder' },
    { $setOnInsert: { sequence: 0 } },
    { upsert: true },
  );
}
