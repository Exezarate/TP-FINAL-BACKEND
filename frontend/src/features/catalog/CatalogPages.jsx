import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation } from '../../api/useMutation.js';
import { useQuery } from '../../api/useQuery.js';
import { useAuth } from '../../app/AuthProvider.jsx';
import { dateLabel, moneyLabel, numberLabel } from '../../app/format.js';
import { useFilters } from '../../app/useFilters.js';
import { Dialog } from '../../components/Dialog.jsx';
import { Alert, QueryState } from '../../components/Feedback.jsx';
import { Field, FormActions, onField, ResourcePicker, SearchField } from '../../components/Forms.jsx';
import { deviceColumns, movementColumns, repairColumns } from '../../components/RecordColumns.jsx';
import { Card, DetailFields, PageHeader, PagedTable, StockStatus } from '../../components/UI.jsx';
import { catalogs, catalogTitle } from './catalog.js';

function catalogColumns(resource) {
  if (resource === 'devices') return deviceColumns;
  const { path } = catalogs[resource];
  const name = { label: 'Nombre', render: (item) => <Link className="table-link" to={`${path}/${item.id}`}>{item.name}</Link> };
  if (resource === 'customers') return [name, { key: 'phone', label: 'Teléfono' }, { key: 'email', label: 'Correo' },
    { label: 'Alta', render: (item) => dateLabel(item.createdAt) }];
  if (resource === 'categories') return [name, { key: 'description', label: 'Descripción' }];
  return [name, { key: 'sku', label: 'SKU' },
    { label: 'Categoría', render: (item) => item.category?.name },
    { label: 'Precio de venta', render: (item) => moneyLabel(item.salePrice) },
    { label: 'Stock', render: (item) => numberLabel(item.stock) },
    { label: 'Disponibilidad', render: (item) => <StockStatus {...item} /> }];
}

export function CatalogList({ resource }) {
  const { user } = useAuth();
  const config = catalogs[resource];
  const filters = useFilters();
  const search = useDeferredValue(filters.read('q').trim());
  const category = filters.read('category');
  const customer = filters.read('customer');
  const stock = filters.read('stock');
  const query = useQuery(`/${resource}`, { q: search, category, customer, stock, page: filters.page });
  const hasFilters = search || category || customer || stock;

  return <>
    <PageHeader title={config.label} description={config.description}
      actions={user.canManageWorkshop && <Link className="button button--primary" to={`${config.path}/${config.newPath}`}><Plus size={19} /> {config.newTitle}</Link>} />
    <Card className="list-card">
      <div className="filter-bar">
        <SearchField value={filters.read('q')} onChange={(value) => filters.update('q', value)} placeholder={config.searchLabel} />
        {resource === 'products' && <>
          <ResourcePicker label="Categoría" path="/categories" value={category} all="Todas"
            onChange={(value) => filters.update('category', value)} />
          <Field label="Disponibilidad" as="select" value={stock} onChange={(event) => filters.update('stock', event.target.value)}>
            <option value="">Todas</option><option value="low">Stock bajo</option>
            <option value="out">Agotado</option><option value="ok">Disponible</option>
          </Field>
        </>}
        {resource === 'devices' && <ResourcePicker label="Cliente" path="/customers" value={customer} all="Todos"
          onChange={(value) => filters.update('customer', value)} />}
        {hasFilters && <button type="button" className="button" onClick={filters.clear}>Limpiar filtros</button>}
      </div>
      <PagedTable query={query} columns={catalogColumns(resource)} onPage={(page) => filters.update('page', page)}
        empty={hasFilters ? 'No se encontraron registros para esos filtros.' : 'Todavía no hay registros.'} />
    </Card>
  </>;
}

function fieldsFor(resource, item) {
  if (resource === 'customers') return [
    ['Teléfono', item.phone], ['Correo electrónico', item.email], ['Dirección', item.address],
    ['Reparaciones realizadas', item.repairCount], ['Alta', dateLabel(item.createdAt)], ['Notas', item.notes],
  ];
  if (resource === 'devices') return [
    ['Cliente', item.customer && <Link to={`/clientes/${item.customer.id}`}>{item.customer.name}</Link>],
    ['Tipo', item.type], ['Marca', item.brand], ['Modelo', item.model],
    ['Número de serie', item.serialNumber], ['Descripción', item.description],
  ];
  if (resource === 'categories') return [['Descripción', item.description], ['Alta', dateLabel(item.createdAt)]];
  return [
    ['SKU', item.sku],
    ['Categoría', item.category && <Link to={`/categorias/${item.category.id}`}>{item.category.name}</Link>],
    ['Precio de compra', moneyLabel(item.purchasePrice)], ['Precio de venta', moneyLabel(item.salePrice)],
    ['Stock actual', numberLabel(item.stock)], ['Stock mínimo', numberLabel(item.minimumStock)],
    ['Disponibilidad', <StockStatus {...item} />], ['Descripción', item.description],
  ];
}

function RelatedList({ title, path, filter, columns, action, empty }) {
  const [page, setPage] = useState(1);
  const query = useQuery(path, { ...filter, page, limit: 10 });
  return <Card title={title} actions={action}>
    <PagedTable query={query} columns={columns} onPage={setPage} empty={empty} />
  </Card>;
}

function DeleteDialog({ config, resource, item, close }) {
  const mutation = useMutation();
  const navigate = useNavigate();

  async function remove(event) {
    event.preventDefault();
    const result = await mutation.submit(`/${resource}/${item.id}`, undefined, { method: 'delete' });
    if (result.ok) navigate(config.path, { state: { notice: 'Registro eliminado.' } });
  }

  return <Dialog title="Confirmar eliminación" busy={mutation.busy} onClose={close}>
    <form onSubmit={remove}>
      <p>¿Querés eliminar el registro «{catalogTitle(resource, item)}»?</p>
      <Alert error={mutation.error} />
      <FormActions busy={mutation.busy} onCancel={close} submitLabel="Eliminar registro" />
    </form>
  </Dialog>;
}

function CatalogRecord({ resource, item }) {
  const { user } = useAuth();
  const config = catalogs[resource];
  const [deleting, setDeleting] = useState(false);

  return <>
    <PageHeader title={catalogTitle(resource, item)} back={config.path} actions={user.canManageWorkshop && <>
      <button type="button" className="button button--danger" onClick={() => setDeleting(true)}><Trash2 size={18} /> Eliminar</button>
      <Link className="button button--primary" to={`${config.path}/${item.id}/editar`}><Pencil size={17} /> Editar</Link>
    </>} />
    <div className="stack">
      <Card title="Datos del registro"><DetailFields fields={fieldsFor(resource, item)} /></Card>
      {resource === 'customers' && <RelatedList title="Dispositivos registrados" path="/devices" filter={{ customer: item.id }}
        columns={deviceColumns} empty="Este cliente todavía no tiene dispositivos."
        action={user.canManageWorkshop && <Link className="button" to={`/dispositivos/nuevo?customer=${item.id}`}><Plus size={16} /> Agregar dispositivo</Link>} />}
      {['customers', 'devices'].includes(resource) && <RelatedList title="Historial de reparaciones" path="/repairs"
        filter={{ [resource === 'customers' ? 'customer' : 'device']: item.id }} columns={repairColumns}
        empty="Todavía no hay órdenes asociadas."
        action={user.canManageWorkshop && <Link className="button" to={`/ordenes/nueva?customer=${resource === 'customers' ? item.id : item.customer?.id}${resource === 'devices' ? `&device=${item.id}` : ''}`}><Plus size={16} /> Nueva orden</Link>} />}
      {resource === 'products' && <RelatedList title="Movimientos del producto" path="/stock-movements" filter={{ product: item.id }}
        columns={movementColumns} empty="Este producto todavía no tiene movimientos."
        action={user.canManageWorkshop && <Link className="button" to={`/movimientos/nuevo?product=${item.id}`}><Plus size={16} /> Registrar movimiento</Link>} />}
    </div>
    {deleting && <DeleteDialog config={config} resource={resource} item={item} close={() => setDeleting(false)} />}
  </>;
}

export function CatalogDetail({ resource }) {
  const { id } = useParams();
  const query = useQuery(`/${resource}/${id}`);
  return <QueryState query={query}>{(item) => <CatalogRecord key={id} resource={resource} item={item} />}</QueryState>;
}

function initialValue(item, name, customer) {
  if (name === 'categoryId') return item?.category?.id ?? '';
  if (name === 'customerId') return item?.customer?.id ?? customer ?? '';
  return item?.[name] ?? '';
}

function CatalogEditor({ resource, item, customer }) {
  const config = catalogs[resource];
  const back = item ? `${config.path}/${item.id}` : config.path;
  const [values, setValues] = useState(() => Object.fromEntries(
    config.fields.map(([name]) => [name, initialValue(item, name, customer)]),
  ));
  const mutation = useMutation();
  const navigate = useNavigate();

  async function save(event) {
    event.preventDefault();
    const payload = { ...values };
    if (resource === 'products') {
      payload.minimumStock = Number(payload.minimumStock);
      payload.purchasePrice = payload.purchasePrice.replace(',', '.');
      payload.salePrice = payload.salePrice.replace(',', '.');
    }
    const result = await mutation.submit(item ? `/${resource}/${item.id}` : `/${resource}`, payload, {
      method: item ? 'put' : 'post',
    });
    if (result.ok) navigate(`${config.path}/${result.data.id}`, { state: { notice: item ? 'Cambios guardados.' : 'Registro creado.' } });
  }

  return <>
    <PageHeader title={item ? `Editar ${config.singular}` : config.newTitle} back={back} />
    <Card title="Datos del registro" className="form-card">
      <form onSubmit={save}>
        <Alert error={mutation.error} />
        {resource === 'customers' && <p className="form-hint">Cargá al menos un teléfono o un correo de contacto.</p>}
        {resource === 'products' && !item && <p className="form-hint">El stock inicial se carga desde Movimientos de stock.</p>}
        <div className="form-grid">
          {config.fields.map(([name, label, { resource: options, ...props }]) => options
            ? <ResourcePicker key={name} label={label} path={options} value={values[name]} {...props}
              onChange={(value) => setValues({ ...values, [name]: value })} />
            : <Field key={name} label={label} value={values[name]} onChange={onField(setValues, name)} {...props} />)}
        </div>
        <FormActions busy={mutation.busy} onCancel={() => navigate(back)} submitLabel={item ? 'Guardar cambios' : 'Crear registro'} />
      </form>
    </Card>
  </>;
}

export function CatalogForm({ resource, editing = false }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const query = useQuery(editing ? `/${resource}/${id}` : null);
  return editing
    ? <QueryState query={query}>{(item) => <CatalogEditor key={id} resource={resource} item={item} />}</QueryState>
    : <CatalogEditor key={resource} resource={resource} customer={params.get('customer')} />;
}
