import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { Counter } from '../models/Counter.js';
import { Customer } from '../models/Customer.js';
import { Device } from '../models/Device.js';
import { Product } from '../models/Product.js';
import { RepairOrder } from '../models/RepairOrder.js';
import { StockMovement } from '../models/StockMovement.js';
import { User } from '../models/User.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const topology = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!topology.setName && topology.msg !== 'isdbgrid') {
    throw new Error('MongoDB debe admitir transacciones mediante un replica set o un clúster fragmentado.');
  }
  const models = [User, Customer, Device, Category, Product, RepairOrder, StockMovement, Counter];
  await Promise.all(models.map((model) => model.init()));
  await Counter.updateOne(
    { _id: 'repairOrder' },
    { $setOnInsert: { sequence: 0 } },
    { upsert: true },
  );
}
