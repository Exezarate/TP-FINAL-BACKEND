import { Customer } from '../models/Customer.js';
import { Product } from '../models/Product.js';
import { RepairOrder } from '../models/RepairOrder.js';
import { StockMovement } from '../models/StockMovement.js';
import { lowStockFilter } from './catalogRepository.js';
import { recentFirst } from './shared.js';

export async function readDashboard() {
  const [statuses, customers, products, lowStockProducts, recentOrders, recentStockMovements] = await Promise.all([
    RepairOrder.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Customer.countDocuments(),
    Product.countDocuments(),
    Product.countDocuments(lowStockFilter),
    RepairOrder.find().select('orderNumber status customer device createdAt').sort(recentFirst).limit(5)
      .populate('customer', 'name').populate('device', 'brand model').lean(),
    StockMovement.find().select('product type quantity newStock createdAt').sort(recentFirst).limit(5)
      .populate('product', 'name sku').lean(),
  ]);
  return { statuses, customers, products, lowStockProducts, recentOrders, recentStockMovements };
}
