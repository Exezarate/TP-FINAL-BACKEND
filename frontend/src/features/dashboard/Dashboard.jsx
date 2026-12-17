import { Activity, AlertTriangle, Box, CalendarDays, CheckCircle2, ClipboardList, Clock3, PackagePlus, Plus, UserRoundPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '../../api/useMutation.js';
import { useQuery } from '../../api/useQuery.js';
import { dateLabel, numberLabel, statusLabels } from '../../app/format.js';
import { Alert, QueryState } from '../../components/Feedback.jsx';
import { Card, MovementType, PageHeader, Status, Table } from '../../components/UI.jsx';

const metrics = [
  ['totalOrders', 'Total de órdenes', ClipboardList, 'red'],
  ['pendingOrders', 'Órdenes pendientes', Clock3, 'amber'],
  ['inProgressOrders', 'En reparación', Activity, 'blue'],
  ['completedOrders', 'Finalizadas', CheckCircle2, 'green'],
];

const summary = [
  ['customers', 'Clientes registrados', Users, '/clientes', 'blue'],
  ['products', 'Productos registrados', Box, '/inventario', 'neutral'],
  ['lowStockProducts', 'Productos con stock bajo', AlertTriangle, '/inventario?stock=low', 'amber'],
];

const colors = ['#64748b', '#7c3aed', '#d47909', '#2563eb', '#0d9488', '#198754', '#d51e35'];

const orderColumns = [
  { label: 'Orden', render: (order) => <Link className="table-link" to={`/ordenes/${order.id}`}>{order.orderNumber}</Link> },
  { label: 'Cliente', render: (order) => order.customer?.name },
  { label: 'Estado', render: (order) => <Status value={order.status} /> },
];
const movementColumns = [
  { label: 'Producto', render: (movement) => <Link className="table-link" to={`/movimientos/${movement.id}`}>{movement.product?.name}</Link> },
  { label: 'Tipo', render: (movement) => <MovementType value={movement.type} /> },
  { label: 'Unidades', render: (movement) => numberLabel(movement.quantity) },
];

function Distribution({ ordersByStatus, total }) {
  let offset = 0;
  const stops = Object.keys(statusLabels).flatMap((status, index) => {
    const count = ordersByStatus[status];
    if (!count) return [];
    const from = offset;
    offset += count / total * 100;
    return [`${colors[index]} ${from}% ${offset}%`];
  });

  return <div className="distribution">
    <div className="donut" style={{ '--distribution': stops.length ? `conic-gradient(${stops.join(', ')})` : '#edf0f3' }}>
      <div><strong>{numberLabel(total)}</strong><span>Órdenes</span></div>
    </div>
    <ul className="chart-legend">
      {Object.entries(statusLabels).map(([status, label], index) => <li key={status}>
        <i style={{ background: colors[index] }} aria-hidden="true"></i><span>{label}</span><strong>{numberLabel(ordersByStatus[status])}</strong>
      </li>)}
    </ul>
  </div>;
}

export function Dashboard() {
  const [revision, setRevision] = useState(0);
  const data = useQuery('/dashboard', {}, revision);
  const examples = useMutation();

  async function loadExamples() {
    const result = await examples.submit('/dashboard/examples');
    if (result.ok) setRevision((current) => current + 1);
  }

  return <>
    <PageHeader title="Panel del taller" description="Seguí las reparaciones y el inventario desde un solo lugar."
      actions={<>
        <Link to="/clientes/nuevo" className="button"><UserRoundPlus size={18} /> Nuevo cliente</Link>
        <Link to="/ordenes/nueva" className="button button--primary"><Plus size={19} /> Nueva orden</Link>
      </>} />
    <QueryState query={data}>{(dashboard) => <div className="dashboard">
      <Alert error={examples.error} />
      {dashboard.hasExampleData && <Alert tone="success">Este taller incluye datos ficticios de ejemplo.</Alert>}
      {dashboard.canLoadExampleData &&
        <Card title="Datos de ejemplo" actions={
          <button type="button" className="button" disabled={examples.busy} onClick={loadExamples}>
            {examples.busy ? 'Cargando…' : 'Cargar datos de ejemplo'}
          </button>
        }><p className="example-card-description">Agregá reparaciones, clientes y repuestos ficticios a tu taller.</p></Card>}
      <div className="overview-title"><h2>Resumen de órdenes</h2><span><CalendarDays size={16} /> {dateLabel(new Date())}</span></div>
      <div className="metric-grid">
        {metrics.map(([key, label, Icon, tone]) => <article className="metric card" key={key}>
          <span className={`metric-icon metric-icon--${tone}`}><Icon size={20} aria-hidden="true" /></span>
          <strong>{numberLabel(dashboard.metrics[key])}</strong>
          <span>{label}</span>
        </article>)}
      </div>
      <div className="dashboard-mid">
        <Card title="Órdenes por estado"><Distribution ordersByStatus={dashboard.ordersByStatus} total={dashboard.metrics.totalOrders} /></Card>
        <Card title="Clientes e inventario" className="summary-card">
          <div className="summary-list">
            {summary.map(([key, label, Icon, path, tone]) => <Link key={key} to={path}>
              <span className={`metric-icon metric-icon--${tone}`}><Icon size={19} aria-hidden="true" /></span>
              <span>{label}</span>
              <strong>{numberLabel(dashboard.metrics[key])}</strong>
            </Link>)}
          </div>
          <Link className="button summary-action" to="/movimientos/nuevo"><PackagePlus size={18} /> Registrar movimiento</Link>
        </Card>
      </div>
      <div className="dashboard-activity">
        <Card title="Últimas órdenes" actions={<Link to="/ordenes" className="text-link">Ver todas</Link>}>
          <Table rows={dashboard.recentOrders} columns={orderColumns} empty="Todavía no se registraron órdenes." />
        </Card>
        <Card title="Últimos movimientos" actions={<Link to="/movimientos" className="text-link">Ver todos</Link>}>
          <Table rows={dashboard.recentStockMovements} columns={movementColumns} empty="Todavía no se registraron movimientos." />
        </Card>
      </div>
    </div>}</QueryState>
  </>;
}
