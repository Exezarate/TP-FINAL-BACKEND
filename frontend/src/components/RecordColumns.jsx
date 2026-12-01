import { Link } from 'react-router-dom';
import { dateLabel, dateTimeLabel, movementLabels, numberLabel } from '../app/format.js';
import { MovementType, Status } from './UI.jsx';

export const repairColumns = [
  { label: 'Orden', render: (order) => <Link className="table-link" to={`/ordenes/${order.id}`}>{order.orderNumber}</Link> },
  { label: 'Cliente', render: (order) => order.customer?.name ?? '—' },
  { label: 'Dispositivo', render: (order) => `${order.device?.brand ?? ''} ${order.device?.model ?? ''}`.trim() || '—' },
  { label: 'Estado', render: (order) => <Status value={order.status} /> },
  { label: 'Ingreso', render: (order) => dateLabel(order.createdAt) },
];

export const deviceColumns = [
  { label: 'Dispositivo', render: (item) => <Link className="table-link" to={`/dispositivos/${item.id}`}>{item.brand} {item.model}</Link> },
  { key: 'type', label: 'Tipo' },
  { key: 'serialNumber', label: 'Número de serie' },
  { label: 'Cliente', render: ({ customer }) => customer?.name ?? '—' },
];

export const movementColumns = [
  { label: 'Producto', render: ({ id, product }) => <Link className="table-link" to={`/movimientos/${id}`}>{product?.name ?? 'Ver movimiento'}</Link> },
  { label: 'Tipo', render: ({ type }) => <MovementType value={type} /> },
  { label: 'Cantidad', render: ({ quantity }) => numberLabel(quantity) },
  { label: 'Stock anterior', render: ({ previousStock }) => numberLabel(previousStock) },
  { label: 'Stock posterior', render: ({ newStock }) => numberLabel(newStock) },
  { label: 'Orden', render: ({ repairOrder }) => repairOrder
    ? <Link to={`/ordenes/${repairOrder.id}`}>{repairOrder.orderNumber}</Link> : '—' },
  { label: 'Fecha', render: ({ createdAt }) => dateTimeLabel(createdAt) },
];

export function movementSummary(movement) {
  return `${movementLabels[movement.type]} · ${movement.product?.name ?? 'Producto'}`;
}
