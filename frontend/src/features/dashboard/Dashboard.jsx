import { Activity, Box, ClipboardList, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '../../api/useQuery.js';
import { useAuth } from '../../app/AuthProvider.jsx';
import { numberLabel, statusLabels } from '../../app/format.js';
import { Wordmark } from '../../app/Layout.jsx';
import { Alert, QueryState } from '../../components/Feedback.jsx';
import { deviceColumns, repairColumns } from '../../components/RecordColumns.jsx';
import { Card, MovementType, PageHeader, Status, StockStatus, Table } from '../../components/UI.jsx';
import { StockForm } from '../stock/StockPages.jsx';

const metrics = [
  ['totalOrders', 'Órdenes registradas', ClipboardList, 'red'],
  ['inProgressOrders', 'En reparación', Activity, 'blue'],
  ['customers', 'Clientes registrados', Users, 'green'],
  ['products', 'Repuestos en catálogo', Box, 'amber'],
];

const publicOrderColumns = [
  { label: 'Número de orden', key: 'orderNumber' },
  { label: 'Equipo', key: 'device' },
  { label: 'Estado', render: ({ status }) => <Status value={status} /> },
];

const publicProductColumns = [
  { label: 'Repuesto', key: 'name' },
  { label: 'SKU', key: 'sku' },
  { label: 'Unidades', render: ({ stock }) => numberLabel(stock) },
  { label: 'Disponibilidad', render: (item) => <StockStatus {...item} /> },
];

function nameLink(path, label) {
  return {
    label,
    render: (item) => <Link className="table-link" to={`${path}/${item.id}`}>{item.name}</Link>,
  };
}

const productColumns = [nameLink('/inventario', 'Repuesto'), ...publicProductColumns.slice(1)];
const customerColumns = [nameLink('/clientes', 'Cliente')];
const categoryColumns = [nameLink('/categorias', 'Categoría')];

const publicMovementColumns = [
  { label: 'Repuesto', render: ({ product }) => product?.name ?? '—' },
  { label: 'Tipo', render: ({ type }) => <MovementType value={type} /> },
  { label: 'Unidades', render: ({ quantity }) => numberLabel(quantity) },
  { label: 'Stock posterior', render: ({ newStock }) => numberLabel(newStock) },
];
const movementColumns = [
  {
    label: 'Repuesto',
    render: ({ id, product }) => <Link className="table-link" to={`/movimientos/${id}`}>{product?.name ?? 'Ver movimiento'}</Link>,
  },
  ...publicMovementColumns.slice(1),
];

const colors = ['#64748b', '#7c3aed', '#d47909', '#2563eb', '#0d9488', '#198754', '#d51e35'];
const publicSections = [
  ['reparaciones', 'Órdenes de reparación'],
  ['repuestos', 'Inventario'],
  ['stock', 'Movimientos de stock'],
];
const memberSections = [
  ['contactos', 'Clientes'],
  ['equipos', 'Dispositivos'],
  ['catalogos', 'Categorías'],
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
        <i style={{ background: colors[index] }} aria-hidden="true" /><span>{label}</span><strong>{numberLabel(ordersByStatus[status])}</strong>
      </li>)}
    </ul>
  </div>;
}

function WorkshopTable({ id, title, rows, columns, children }) {
  return <section id={id} aria-label={title}>
    <Card title={title} actions={children}>
      <Table rows={rows} columns={columns} />
    </Card>
  </section>;
}

function WorkshopRecords({ data, signedIn }) {
  return <div className="public-workshop-content">
    <div className="metric-grid">
      {metrics.map(([key, label, Icon, tone]) => <article className="metric card" key={key}>
        <span className={`metric-icon metric-icon--${tone}`}><Icon size={20} aria-hidden="true" /></span>
        <strong>{numberLabel(data.metrics[key])}</strong>
        <span>{label}</span>
      </article>)}
    </div>
    {data.ordersByStatus && <Card title="Órdenes por estado">
      <Distribution ordersByStatus={data.ordersByStatus} total={data.metrics.totalOrders} />
    </Card>}
    <WorkshopTable id="reparaciones" title="Últimas reparaciones"
      rows={signedIn ? data.recentOrders : data.orders} columns={signedIn ? repairColumns : publicOrderColumns}>
      {signedIn && <Link className="text-link" to="/ordenes">Ver todas las órdenes</Link>}
    </WorkshopTable>
    <WorkshopTable id="repuestos" title="Inventario de repuestos"
      rows={data.products ?? []} columns={signedIn ? productColumns : publicProductColumns}>
      {signedIn && <>
        <Link className="text-link" to="/inventario">Ver todos los productos</Link>
        <Link className="button" to="/inventario/nuevo">Nuevo producto</Link>
      </>}
    </WorkshopTable>
    <WorkshopTable id="stock" title="Últimos movimientos"
      rows={(signedIn ? data.recentStockMovements : data.movements) ?? []} columns={signedIn ? movementColumns : publicMovementColumns}>
      {signedIn && <Link className="text-link" to="/movimientos">Ver todos los movimientos</Link>}
    </WorkshopTable>
    {signedIn && <>
      <WorkshopTable id="contactos" title="Clientes" rows={data.customers ?? []} columns={customerColumns}>
        <Link className="text-link" to="/clientes">Ver todos los clientes</Link>
        <Link className="button" to="/clientes/nuevo">Nuevo cliente</Link>
      </WorkshopTable>
      <WorkshopTable id="equipos" title="Dispositivos" rows={data.devices ?? []} columns={deviceColumns}>
        <Link className="text-link" to="/dispositivos">Ver todos los dispositivos</Link>
        <Link className="button" to="/dispositivos/nuevo">Nuevo dispositivo</Link>
      </WorkshopTable>
      <WorkshopTable id="catalogos" title="Categorías" rows={data.categories ?? []} columns={categoryColumns}>
        <Link className="text-link" to="/categorias">Ver todas las categorías</Link>
        <Link className="button" to="/categorias/nueva">Nueva categoría</Link>
      </WorkshopTable>
    </>}
  </div>;
}

export function Dashboard() {
  const { user, signOut } = useAuth();
  const signedIn = Boolean(user?.canAccessWorkshop);
  const [revision, setRevision] = useState(0);
  const [movementOpen, setMovementOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const workshop = useQuery(signedIn ? '/dashboard' : '/public/workshop', {}, revision);

  function movementSaved() {
    setMovementOpen(false);
    setNotice('Movimiento registrado y stock actualizado.');
    setRevision((current) => current + 1);
  }

  return <div className="public-workshop">
    <header className="public-workshop-bar">
      <Link to="/" className="logo-link" aria-label="Inicio de TALLER PRO"><Wordmark /></Link>
      <div className="page-actions">
        {user ? <>
          <Link className="button" to="/perfil">Mi perfil</Link>
          <button className="button" type="button" onClick={() => { signOut(); setNotice(''); }}>Cerrar sesión</button>
        </> : <Link to="/ingresar" className="button button--primary">Iniciar sesión</Link>}
      </div>
    </header>
    <main>
      <PageHeader title="Panel general del taller" description="Consultá las reparaciones recientes y el inventario del taller."
        actions={signedIn && <>
          <Link className="button" to="/ordenes/nueva">Nueva orden</Link>
          <button className="button button--primary" type="button" onClick={() => { setNotice(''); setMovementOpen(true); }}>
            Registrar movimiento
          </button>
        </>} />
      <nav className="public-workshop-nav" aria-label="Secciones del taller">
        {[...publicSections, ...(signedIn ? memberSections : [])].map(([id, label]) =>
          <a key={id} className="button" href={`#${id}`}>{label}</a>)}
      </nav>
      <Alert tone="success">{notice}</Alert>
      <QueryState query={workshop}>{(data) => <WorkshopRecords data={data} signedIn={signedIn} />}</QueryState>
    </main>
    {signedIn && movementOpen && <StockForm onSaved={movementSaved} onCancel={() => setMovementOpen(false)} />}
  </div>;
}
