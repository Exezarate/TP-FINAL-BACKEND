import { Activity, Box, ClipboardList, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '../../api/useQuery.js';
import { numberLabel } from '../../app/format.js';
import { Wordmark } from '../../app/Layout.jsx';
import { QueryState } from '../../components/Feedback.jsx';
import { Card, PageHeader, Status, StockStatus, Table } from '../../components/UI.jsx';

const metrics = [
  ['totalOrders', 'Órdenes registradas', ClipboardList, 'red'],
  ['inProgressOrders', 'En reparación', Activity, 'blue'],
  ['customers', 'Clientes registrados', Users, 'green'],
  ['products', 'Repuestos en catálogo', Box, 'amber'],
];

const orderColumns = [
  { label: 'Número de orden', key: 'orderNumber' },
  { label: 'Equipo', key: 'device' },
  { label: 'Estado', render: ({ status }) => <Status value={status} /> },
];

const productColumns = [
  { label: 'Repuesto', key: 'name' },
  { label: 'SKU', key: 'sku' },
  { label: 'Unidades', render: ({ stock }) => numberLabel(stock) },
  { label: 'Disponibilidad', render: ({ stock, minimumStock }) => <StockStatus stock={stock} minimumStock={minimumStock} /> },
];

export function PublicWorkshop() {
  const workshop = useQuery('/public/workshop');

  return <div className="public-workshop">
    <header className="public-workshop-bar">
      <Link to="/" className="logo-link" aria-label="Inicio de TALLER PRO"><Wordmark /></Link>
      <Link to="/gestion" className="button button--primary">Área de gestión</Link>
    </header>
    <main>
      <PageHeader title="Panel general del taller" description="Consultá las reparaciones recientes y el inventario del taller." />
      <nav className="public-workshop-nav" aria-label="Secciones del taller">
        <a className="button" href="#reparaciones">Órdenes de reparación</a>
        <a className="button" href="#repuestos">Inventario</a>
      </nav>
      <QueryState query={workshop}>{({ metrics: counts, orders, products }) => <div className="public-workshop-content">
        <div className="metric-grid">
          {metrics.map(([key, label, Icon, tone]) => <article className="metric card" key={key}>
            <span className={`metric-icon metric-icon--${tone}`}><Icon size={20} aria-hidden="true" /></span>
            <strong>{numberLabel(counts[key])}</strong>
            <span>{label}</span>
          </article>)}
        </div>
        <section id="reparaciones" aria-label="Órdenes recientes">
          <Card title="Últimas reparaciones"><Table rows={orders} columns={orderColumns} /></Card>
        </section>
        <section id="repuestos" aria-label="Inventario público">
          <Card title="Inventario de repuestos"><Table rows={products} columns={productColumns} /></Card>
        </section>
      </div>}</QueryState>
    </main>
  </div>;
}
