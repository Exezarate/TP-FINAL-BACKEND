import { repairStatuses } from '../models/RepairOrder.js';
import { readDashboard } from '../repositories/dashboardRepository.js';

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
