import { repairStatuses } from '../models/RepairOrder.js';
import { readDashboard, readDashboardCatalogs, readPublicProducts } from '../repositories/dashboardRepository.js';
import { generalWorkshop } from '../repositories/shared.js';

export async function getDashboard(workshop) {
  const { statuses, recentOrders, recentStockMovements, ...counts } = await readDashboard(workshop);
  const ordersByStatus = Object.fromEntries(repairStatuses.map((status) => [status, 0]));
  for (const { _id, count } of statuses) ordersByStatus[_id] = count;

  return {
    metrics: {
      totalOrders: Object.values(ordersByStatus).reduce((total, count) => total + count, 0),
      pendingOrders: ordersByStatus.RECEIVED + ordersByStatus.IN_DIAGNOSIS + ordersByStatus.QUOTE_PENDING,
      inProgressOrders: ordersByStatus.IN_REPAIR,
      completedOrders: ordersByStatus.REPAIR_COMPLETED + ordersByStatus.DELIVERED,
      ...counts,
    },
    ordersByStatus,
    recentOrders,
    recentStockMovements,
  };
}

export async function getWorkshopDashboard(workshop) {
  const [dashboard, catalogs] = await Promise.all([getDashboard(workshop), readDashboardCatalogs(workshop)]);
  return { ...dashboard, ...catalogs };
}

export async function getPublicWorkshop() {
  const [dashboard, products] = await Promise.all([
    getDashboard(generalWorkshop),
    readPublicProducts(generalWorkshop),
  ]);
  return {
    metrics: dashboard.metrics,
    ordersByStatus: dashboard.ordersByStatus,
    orders: dashboard.recentOrders.map(({ orderNumber, status, device }) => ({
      id: orderNumber, orderNumber, status,
      device: [device?.brand, device?.model].filter(Boolean).join(' '),
    })),
    products: products.map(({ sku, name, stock, minimumStock }) => ({ id: sku, sku, name, stock, minimumStock })),
    movements: dashboard.recentStockMovements.map(({ _id, product, type, quantity, newStock }) => ({
      id: _id, product: product && { name: product.name }, type, quantity, newStock,
    })),
  };
}
