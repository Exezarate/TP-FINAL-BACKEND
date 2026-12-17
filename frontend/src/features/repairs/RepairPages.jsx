import { ClipboardPlus, PackagePlus, Pencil } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation } from '../../api/useMutation.js';
import { useQuery } from '../../api/useQuery.js';
import { useAuth } from '../../app/AuthProvider.jsx';
import { dateRange, dateTimeLabel, moneyLabel, statusLabels } from '../../app/format.js';
import { useFilters } from '../../app/useFilters.js';
import { DateFilters } from '../../components/DateFilters.jsx';
import { Dialog } from '../../components/Dialog.jsx';
import { Alert, QueryState } from '../../components/Feedback.jsx';
import { Field, FormActions, onField, ResourcePicker, SearchField } from '../../components/Forms.jsx';
import { movementColumns, repairColumns } from '../../components/RecordColumns.jsx';
import { Card, DetailFields, PageHeader, PagedTable, Status } from '../../components/UI.jsx';

const nextStatus = {
  RECEIVED: 'IN_DIAGNOSIS',
  IN_DIAGNOSIS: 'QUOTE_PENDING',
  QUOTE_PENDING: 'IN_REPAIR',
  IN_REPAIR: 'REPAIR_COMPLETED',
  REPAIR_COMPLETED: 'DELIVERED',
};

const stepLabels = {
  IN_DIAGNOSIS: 'Iniciar diagnóstico',
  QUOTE_PENDING: 'Pasar a presupuesto',
  IN_REPAIR: 'Iniciar reparación',
  REPAIR_COMPLETED: 'Finalizar reparación',
  DELIVERED: 'Marcar como entregada',
  CANCELLED: 'Cancelar orden',
};

export function RepairList() {
  const { user } = useAuth();
  const filters = useFilters();
  const orderNumber = useDeferredValue(filters.read('orderNumber').trim());
  const status = filters.read('status');
  const customer = filters.read('customer');
  const hasFilters = orderNumber || status || customer || filters.read('from') || filters.read('to');
  const query = useQuery('/repairs', { orderNumber, status, customer, page: filters.page, ...dateRange(filters.read('from'), filters.read('to')) });

  return <>
    <PageHeader title="Órdenes de reparación" description="Consultá el estado de los trabajos del taller."
      actions={user.canManageWorkshop && <Link className="button button--primary" to="/ordenes/nueva"><ClipboardPlus size={18} /> Nueva orden</Link>} />
    <Card>
      <div className="filter-bar">
        <SearchField label="Número de orden" value={filters.read('orderNumber')} onChange={(value) => filters.update('orderNumber', value)}
          placeholder="Buscar número de orden" />
        <Field label="Estado" as="select" value={status} onChange={(event) => filters.update('status', event.target.value)}>
          <option value="">Todos</option>
          {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Field>
        <ResourcePicker label="Cliente" path="/customers" value={customer} all="Todos" onChange={(value) => filters.update('customer', value)} />
        <DateFilters filters={filters} />
        {hasFilters && <button type="button" className="button" onClick={filters.clear}>Limpiar filtros</button>}
      </div>
      <PagedTable query={query} columns={repairColumns} onPage={(page) => filters.update('page', page)}
        empty={hasFilters ? 'No se encontraron órdenes para esos filtros.' : 'Todavía no se registraron órdenes.'} />
    </Card>
  </>;
}

function StatusDialog({ order, target, close, changed, stale }) {
  const [reason, setReason] = useState('');
  const mutation = useMutation();

  async function save(event) {
    event.preventDefault();
    const result = await mutation.submit(`/repairs/${order.id}/status`, {
      status: target, expectedStatus: order.status, ...(reason && { reason }),
    }, { method: 'patch' });
    if (result.ok) changed('Estado actualizado.');
    else if (result.error?.code === 'STALE_STATUS') stale(result.error);
  }

  return <Dialog title={stepLabels[target]} onClose={close} busy={mutation.busy}>
    <form onSubmit={save}>
      <p>La orden {order.orderNumber} pasará a «{statusLabels[target]}».</p>
      <Alert error={mutation.error} />
      <Field label={target === 'CANCELLED' ? 'Motivo de cancelación' : 'Motivo (opcional)'} as="textarea"
        maxLength={3000} value={reason} required={target === 'CANCELLED'} onChange={(event) => setReason(event.target.value)} />
      <FormActions onCancel={close} submitLabel="Confirmar cambio" busy={mutation.busy} />
    </form>
  </Dialog>;
}

function PartDialog({ order, close, changed }) {
  const [values, setValues] = useState({ productId: '', quantity: '', reason: '' });
  const mutation = useMutation();

  async function save(event) {
    event.preventDefault();
    const result = await mutation.submit(`/repairs/${order.id}/parts`, { ...values, quantity: Number(values.quantity) }, { stock: true });
    if (result.ok) changed('Repuesto registrado y stock actualizado.');
  }

  return <Dialog title="Registrar repuesto" onClose={close} busy={mutation.busy}>
    <form onSubmit={save}>
      <Alert error={mutation.error} />
      <div className="form-grid">
        <ResourcePicker label="Producto" path="/products" value={values.productId} required
          onChange={(productId) => setValues({ ...values, productId })} />
        <Field label="Cantidad" type="number" step="1" min="1" required value={values.quantity} onChange={onField(setValues, 'quantity')} />
        <Field label="Motivo" as="textarea" className="wide" maxLength={1500} required value={values.reason} onChange={onField(setValues, 'reason')} />
      </div>
      <FormActions onCancel={close} submitLabel="Confirmar salida" busy={mutation.busy} />
    </form>
  </Dialog>;
}

function RepairRecord({ order, revision, changed, stale }) {
  const { user } = useAuth();
  const [target, setTarget] = useState('');
  const [partsOpen, setPartsOpen] = useState(false);
  const [page, setPage] = useState(1);
  const history = useQuery(`/repairs/${order.id}/history`, {}, revision);
  const parts = useQuery('/stock-movements', { repairOrder: order.id, page }, revision);
  const next = user.canManageWorkshop ? nextStatus[order.status] : undefined;
  const costNeeded = (next === 'IN_REPAIR' && order.estimatedCost == null) ||
    (next === 'REPAIR_COMPLETED' && order.finalCost == null);

  return <>
    <PageHeader title={order.orderNumber} description={[order.device?.brand, order.device?.model].filter(Boolean).join(' ')} back="/ordenes"
      actions={next && <>
        {order.status === 'IN_REPAIR' && <button type="button" className="button" onClick={() => setPartsOpen(true)}>
          <PackagePlus size={18} /> Registrar repuesto
        </button>}
        <Link className="button button--primary" to={`/ordenes/${order.id}/editar`}><Pencil size={17} /> Editar orden</Link>
      </>} />
    <div className="record-grid">
      <div className="stack">
        <Card title="Información de la orden" actions={<Status value={order.status} />}>
          <DetailFields fields={[
            ['Cliente', order.customer && <Link to={`/clientes/${order.customer.id}`}>{order.customer.name}</Link>],
            ['Dispositivo', order.device && <Link to={`/dispositivos/${order.device.id}`}>{order.device.brand} {order.device.model}</Link>],
            ['Categoría', order.category?.name], ['Ingreso', dateTimeLabel(order.createdAt)],
            ['Presupuesto estimado', moneyLabel(order.estimatedCost)], ['Costo final', moneyLabel(order.finalCost)],
            ['Recibido por', order.createdBy?.name],
          ]} />
        </Card>
        <Card title="Diagnóstico y observaciones"><DetailFields fields={[
          ['Problema informado', order.problemDescription], ['Diagnóstico', order.diagnosis], ['Observaciones', order.observations],
        ]} /></Card>
      </div>
      <Card title="Historial de estados" className="history-card">
        {next && <div className="status-actions">
          {costNeeded && <p>Completá {next === 'IN_REPAIR' ? 'el presupuesto estimado' : 'el costo final'} antes de avanzar.</p>}
          <div>
            <button type="button" className="button button--primary" disabled={costNeeded} onClick={() => setTarget(next)}>{stepLabels[next]}</button>
            <button type="button" className="button button--danger" onClick={() => setTarget('CANCELLED')}>Cancelar orden</button>
          </div>
        </div>}
        <QueryState query={history}>{(events) => <ol className="timeline">
          {events.map((event, index) => <li key={`${event.changedAt}-${index}`}>
            <Status value={event.to} />
            <span>{dateTimeLabel(event.changedAt)} · {event.changedBy?.name ?? 'Usuario'}</span>
            {event.reason && <p>{event.reason}</p>}
          </li>)}
        </ol>}</QueryState>
      </Card>
    </div>
    <Card title="Repuestos utilizados" className="related-card">
      <PagedTable query={parts} columns={movementColumns} onPage={setPage} empty="Todavía no se registraron repuestos para esta orden." />
    </Card>
    {target && <StatusDialog order={order} target={target} close={() => setTarget('')} changed={changed} stale={stale} />}
    {partsOpen && <PartDialog order={order} close={() => setPartsOpen(false)} changed={changed} />}
  </>;
}

export function RepairDetail() {
  const { id } = useParams();
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);
  const query = useQuery(`/repairs/${id}`, {}, revision);

  function refresh(message) {
    setNotice(message);
    setError(null);
    setRevision((value) => value + 1);
  }

  return <>
    <Alert tone="success">{notice}</Alert>
    <Alert error={error} />
    <QueryState query={query}>{(order) => <RepairRecord key={id} order={order} revision={revision} changed={refresh}
      stale={(issue) => { refresh(null); setError(issue); }} />}</QueryState>
  </>;
}

function RepairEditor({ order, initialCustomer = '', initialDevice = '' }) {
  const [values, setValues] = useState({
    customerId: initialCustomer, deviceId: initialDevice, categoryId: order?.category?.id ?? '',
    problemDescription: order?.problemDescription ?? '', diagnosis: order?.diagnosis ?? '',
    estimatedCost: order?.estimatedCost ?? '', finalCost: order?.finalCost ?? '', observations: order?.observations ?? '',
  });
  const mutation = useMutation();
  const navigate = useNavigate();
  const back = order ? `/ordenes/${order.id}` : '/ordenes';

  async function save(event) {
    event.preventDefault();
    const { customerId, deviceId, finalCost, estimatedCost, ...fields } = values;
    const monetary = (value) => value ? value.replace(',', '.') : null;
    const payload = {
      ...fields,
      estimatedCost: monetary(estimatedCost),
      ...(order ? { finalCost: monetary(finalCost) } : { customerId, deviceId }),
    };
    const result = await mutation.submit(order ? `/repairs/${order.id}` : '/repairs', payload, { method: order ? 'put' : 'post' });
    if (result.ok) navigate(`/ordenes/${result.data.id}`, { state: { notice: order ? 'Cambios guardados.' : 'Orden registrada.' } });
  }

  if (order && !nextStatus[order.status]) {
    return <><PageHeader title={order.orderNumber} back={back} /><Alert tone="info">Esta orden quedó cerrada y está disponible para consulta.</Alert></>;
  }

  return <>
    <PageHeader title={order ? `Editar orden ${order.orderNumber}` : 'Nueva orden de reparación'} back={back} />
    <form className="stack" onSubmit={save}>
      <Alert error={mutation.error} />
      <Card title="Ingreso del dispositivo" className="form-card">
        <div className="form-grid">
          {order ? <>
            <p className="form-hint">Cliente · {order.customer?.name}</p>
            <p className="form-hint">Dispositivo · {order.device?.brand} {order.device?.model}</p>
          </> : <>
            <ResourcePicker label="Cliente" path="/customers" value={values.customerId} required
              onChange={(customerId) => setValues({ ...values, customerId, deviceId: '' })} />
            <ResourcePicker label="Dispositivo" path="/devices" value={values.deviceId} required disabled={!values.customerId}
              filters={{ customer: values.customerId }} onChange={(deviceId) => setValues({ ...values, deviceId })} />
          </>}
          <ResourcePicker label="Categoría de reparación" path="/categories" value={values.categoryId} required
            onChange={(categoryId) => setValues({ ...values, categoryId })} />
          <Field label="Problema informado" as="textarea" className="wide" maxLength={3000} required
            value={values.problemDescription} onChange={onField(setValues, 'problemDescription')} />
        </div>
      </Card>
      <Card title="Diagnóstico y presupuesto" className="form-card">
        <div className="form-grid">
          <Field label="Diagnóstico" as="textarea" className="wide" maxLength={3000} value={values.diagnosis} onChange={onField(setValues, 'diagnosis')} />
          <Field label="Presupuesto estimado" inputMode="decimal" pattern="[0-9]{1,12}([.,][0-9]{1,2})?" value={values.estimatedCost}
            required={order && ['IN_REPAIR', 'REPAIR_COMPLETED'].includes(order.status)} onChange={onField(setValues, 'estimatedCost')} />
          {order && <Field label="Costo final" inputMode="decimal" pattern="[0-9]{1,12}([.,][0-9]{1,2})?" value={values.finalCost}
            required={order.status === 'REPAIR_COMPLETED'} onChange={onField(setValues, 'finalCost')} />}
          <Field label="Observaciones" as="textarea" className="wide" maxLength={3000} value={values.observations} onChange={onField(setValues, 'observations')} />
        </div>
        <FormActions busy={mutation.busy} onCancel={() => navigate(back)} submitLabel={order ? 'Guardar cambios' : 'Crear orden'} />
      </Card>
    </form>
  </>;
}

export function RepairForm({ editing = false }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const query = useQuery(editing ? `/repairs/${id}` : null);
  return editing
    ? <QueryState query={query}>{(order) => <RepairEditor key={id} order={order} />}</QueryState>
    : <RepairEditor initialCustomer={params.get('customer') ?? ''} initialDevice={params.get('device') ?? ''} />;
}
