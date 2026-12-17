import { PackagePlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation } from '../../api/useMutation.js';
import { useQuery } from '../../api/useQuery.js';
import { dateRange, dateTimeLabel, movementLabels, numberLabel } from '../../app/format.js';
import { useFilters } from '../../app/useFilters.js';
import { DateFilters } from '../../components/DateFilters.jsx';
import { Dialog } from '../../components/Dialog.jsx';
import { Alert, QueryState } from '../../components/Feedback.jsx';
import { Field, FormActions, onField, ResourcePicker } from '../../components/Forms.jsx';
import { movementColumns, movementSummary } from '../../components/RecordColumns.jsx';
import { Card, DetailFields, MovementType, PageHeader, PagedTable } from '../../components/UI.jsx';

export function StockList() {
  const filters = useFilters();
  const type = filters.read('type');
  const product = filters.read('product');
  const repairOrder = filters.read('repairOrder');
  const hasFilters = type || product || repairOrder || filters.read('from') || filters.read('to');
  const query = useQuery('/stock-movements', { type, product, repairOrder, page: filters.page, ...dateRange(filters.read('from'), filters.read('to')) });

  return <>
    <PageHeader title="Movimientos de stock" description="Consultá el historial de entradas, salidas y ajustes."
      actions={<Link className="button button--primary" to="/movimientos/nuevo"><PackagePlus size={19} /> Registrar movimiento</Link>} />
    <Card>
      <div className="filter-bar">
        <ResourcePicker label="Producto" path="/products" value={product} all="Todos" onChange={(value) => filters.update('product', value)} />
        <ResourcePicker label="Orden" path="/repairs" value={repairOrder} all="Todas" searchParam="orderNumber" placeholder="Buscar número exacto"
          onChange={(value) => filters.update('repairOrder', value)} />
        <Field label="Tipo de movimiento" as="select" value={type} onChange={(event) => filters.update('type', event.target.value)}>
          <option value="">Todos</option>
          {Object.entries(movementLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Field>
        <DateFilters filters={filters} />
        {hasFilters && <button type="button" className="button" onClick={filters.clear}>Limpiar filtros</button>}
      </div>
      <PagedTable query={query} columns={movementColumns} onPage={(page) => filters.update('page', page)}
        empty={hasFilters ? 'No se encontraron movimientos para esos filtros.' : 'Todavía no se registraron movimientos.'} />
    </Card>
  </>;
}

export function StockDetail() {
  const { id } = useParams();
  const query = useQuery(`/stock-movements/${id}`);
  return <QueryState query={query}>{(item) => <>
    <PageHeader title={movementSummary(item)} back="/movimientos" />
    <Card title="Detalle del movimiento" actions={<MovementType value={item.type} />}>
      <DetailFields fields={[
        ['Producto', item.product && <Link to={`/inventario/${item.product.id}`}>{item.product.name}</Link>],
        ['SKU', item.product?.sku], ['Cantidad', numberLabel(item.quantity)],
        ['Stock anterior', numberLabel(item.previousStock)], ['Stock posterior', numberLabel(item.newStock)],
        ['Orden vinculada', item.repairOrder && <Link to={`/ordenes/${item.repairOrder.id}`}>{item.repairOrder.orderNumber}</Link>],
        ['Responsable', item.user?.name], ['Fecha', dateTimeLabel(item.createdAt)], ['Motivo', item.reason],
      ]} />
    </Card>
  </>}</QueryState>;
}

export function StockForm({ onSaved, onCancel }) {
  const [params] = useSearchParams();
  const [values, setValues] = useState({ productId: params.get('product') ?? '', type: 'ENTRY', quantity: '', reason: '' });
  const mutation = useMutation();
  const navigate = useNavigate();
  const product = useQuery(values.productId ? `/products/${values.productId}` : null);
  const adjustment = values.type === 'ADJUSTMENT';

  async function save(event) {
    event.preventDefault();
    const result = await mutation.submit('/stock-movements', { ...values, quantity: Number(values.quantity) }, { stock: true });
    if (!result.ok) return;
    if (onSaved) onSaved();
    else navigate(`/movimientos/${result.data.id}`, { state: { notice: 'Movimiento registrado y stock actualizado.' } });
  }

  const form = <form onSubmit={save}>
    <Alert error={mutation.error} />
    <div className="form-grid">
      <ResourcePicker label="Producto" path="/products" value={values.productId} required
        onChange={(productId) => setValues({ ...values, productId })} />
      <Field label="Tipo de movimiento" as="select" required value={values.type} onChange={onField(setValues, 'type')}>
        {Object.entries(movementLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </Field>
      <Field label={adjustment ? 'Stock objetivo' : 'Cantidad'} type="number" step="1" min={adjustment ? 0 : 1}
        max={values.type === 'EXIT' && product.data ? product.data.stock : Number.MAX_SAFE_INTEGER} required
        hint={product.data ? `Stock actual: ${numberLabel(product.data.stock)}` : undefined}
        value={values.quantity} onChange={onField(setValues, 'quantity')} />
      <Field label="Motivo" as="textarea" className="wide" maxLength={1500} required value={values.reason} onChange={onField(setValues, 'reason')} />
    </div>
    <FormActions busy={mutation.busy} onCancel={onCancel ?? (() => navigate('/movimientos'))} submitLabel="Registrar movimiento" />
  </form>;

  if (onSaved) return <Dialog title="Registrar movimiento" onClose={onCancel} busy={mutation.busy}>{form}</Dialog>;

  return <>
    <PageHeader title="Registrar movimiento" back="/movimientos" />
    <Card title="Datos del movimiento" className="form-card">{form}</Card>
  </>;
}
