import { Category } from '../models/Category.js';
import { Customer } from '../models/Customer.js';
import { Device } from '../models/Device.js';
import { Product } from '../models/Product.js';
import { RepairOrder } from '../models/RepairOrder.js';
import { StockMovement } from '../models/StockMovement.js';
import { lowStockFilter } from './catalogRepository.js';
import { recentFirst, workshopFilter } from './shared.js';

export function readPublicProducts(workshop) {
  return Product.find(workshopFilter(workshop)).select('name sku stock minimumStock')
    .sort(recentFirst).limit(20).lean();
}

export async function readDashboardCatalogs(workshop) {
  const scope = workshopFilter(workshop);
  const [customers, devices, categories, products] = await Promise.all([
    Customer.find(scope).select('name').sort(recentFirst).limit(5).lean(),
    Device.find(scope).select('brand model type serialNumber customer').sort(recentFirst).limit(5)
      .populate('customer', 'name').lean(),
    Category.find(scope).select('name').sort(recentFirst).limit(5).lean(),
    readPublicProducts(workshop),
  ]);
  return { customers, devices, categories, products };
}

export async function readDashboard(workshop) {
  const scope = workshopFilter(workshop);
  const [statuses, customers, products, lowStockProducts, recentOrders, recentStockMovements] = await Promise.all([
    RepairOrder.aggregate([{ $match: scope }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Customer.countDocuments(scope),
    Product.countDocuments(scope),
    Product.countDocuments({ ...scope, ...lowStockFilter }),
    RepairOrder.find(scope).select('orderNumber status customer device createdAt').sort(recentFirst).limit(5)
      .populate('customer', 'name').populate('device', 'brand model').lean(),
    StockMovement.find(scope).select('product type quantity newStock createdAt').sort(recentFirst).limit(5)
      .populate('product', 'name sku').lean(),
  ]);
  return { statuses, customers, products, lowStockProducts, recentOrders, recentStockMovements };
}
