import { Link } from 'react-router-dom';
import { useQuery } from '../../api/useQuery.js';
import { numberLabel } from '../../app/format.js';
import { Wordmark } from '../../app/Layout.jsx';
import { QueryState } from '../../components/Feedback.jsx';
import { Card, PageHeader, Status, StockStatus, Table } from '../../components/UI.jsx';

const orderColumns = [
  { label: 'Cliente', key: 'customer' },
  { label: 'Equipo', key: 'device' },
  { label: 'Problema informado', key: 'problemDescription' },
  { label: 'Estado', render: ({ status }) => <Status value={status} /> },
];

const productColumns = [
  { label: 'Repuesto', key: 'name' },
  { label: 'SKU', key: 'sku' },
  { label: 'Unidades', render: ({ stock }) => numberLabel(stock) },
  { label: 'Disponibilidad', render: ({ stock, minimumStock }) => <StockStatus stock={stock} minimumStock={minimumStock} /> },
];

export function ExamplePreview() {
  const examples = useQuery('/examples');

  return <main className="example-preview">
    <Link to="/ingresar" className="logo-link"><Wordmark /></Link>
    <PageHeader title="Demostración de TALLER PRO" description="Explorá órdenes de reparación y repuestos con datos ficticios."
      actions={<Link to="/registro" className="button button--primary">Crear una cuenta</Link>} />
    <QueryState query={examples}>{({ orders, products }) => <div className="example-preview-content">
      <Card title="Órdenes de ejemplo"><Table rows={orders} columns={orderColumns} /></Card>
      <Card title="Inventario de ejemplo"><Table rows={products} columns={productColumns} /></Card>
    </div>}</QueryState>
  </main>;
}
