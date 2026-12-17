import { Customer } from '../models/Customer.js';
import { Product } from '../models/Product.js';
import { RepairOrder } from '../models/RepairOrder.js';
import { StockMovement } from '../models/StockMovement.js';
import { lowStockFilter } from './catalogRepository.js';
import { recentFirst, workshopFilter } from './shared.js';

export function readPublicProducts(workshop) {
  return Product.find(workshopFilter(workshop)).select('name sku stock minimumStock')
    .sort(recentFirst).limit(20).lean();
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
