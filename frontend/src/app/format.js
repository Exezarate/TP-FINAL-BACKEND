const currency = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' });
const date = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium' });
const dateTime = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeStyle: 'short' });
const numeric = new Intl.NumberFormat('es-AR');

export const moneyLabel = (value) => value == null ? 'Sin definir' : currency.format(value);
export const dateLabel = (value) => value ? date.format(new Date(value)) : '—';
export const dateTimeLabel = (value) => value ? dateTime.format(new Date(value)) : '—';
export const numberLabel = (value) => numeric.format(value);
export const initials = (name) => (name ?? '').trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();

export function dateRange(from, to) {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (Number.isFinite(end.valueOf())) end.setDate(end.getDate() + 1);
  return {
    from: Number.isFinite(start.valueOf()) ? start.toISOString() : undefined,
    to: Number.isFinite(end.valueOf()) ? end.toISOString() : undefined,
  };
}

export const statusLabels = {
  RECEIVED: 'Recibido',
  IN_DIAGNOSIS: 'En diagnóstico',
  QUOTE_PENDING: 'Presupuesto pendiente',
  IN_REPAIR: 'En reparación',
  REPAIR_COMPLETED: 'Reparación finalizada',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};

export const movementLabels = { ENTRY: 'Entrada', EXIT: 'Salida', ADJUSTMENT: 'Ajuste' };
