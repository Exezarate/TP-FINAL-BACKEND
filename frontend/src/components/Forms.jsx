import { Search } from 'lucide-react';
import { useDeferredValue, useId, useState } from 'react';
import { useQuery } from '../api/useQuery.js';

export function Field({ label, hint, children, as, className = '', ...props }) {
  const id = useId();
  const common = { id, 'aria-describedby': hint ? `${id}-hint` : undefined, ...props };
  return <div className={`field ${className}`}>
    <label htmlFor={id}>{label}</label>
    {as === 'textarea' ? <textarea {...common} rows={props.rows ?? 3} />
      : as === 'select' ? <select {...common}>{children}</select>
      : <input {...common} />}
    {hint && <small id={`${id}-hint`}>{hint}</small>}
  </div>;
}

export function SearchField({ label = 'Buscar', value, onChange, placeholder }) {
  return <label className="search-field">
    <span className="sr-only">{label}</span>
    <Search size={18} aria-hidden="true" />
    <input type="search" value={value} maxLength={120} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
  </label>;
}

const labelForResource = {
  '/customers': (item) => item.name,
  '/devices': (item) => `${item.brand} ${item.model}${item.serialNumber ? ` · ${item.serialNumber}` : ''}`,
  '/categories': (item) => item.name,
  '/products': (item) => `${item.name} · ${item.sku}`,
  '/repairs': (item) => item.orderNumber,
};

export function ResourcePicker({
  label, path, value = '', onChange, required, disabled, filters, all,
  searchParam = 'q', placeholder = 'Filtrar opciones',
}) {
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const items = useQuery(disabled ? null : path, { ...filters, [searchParam]: q, limit: 30 });
  const listed = items.data?.some((item) => item.id === value);
  const selected = useQuery(value && !listed ? `${path}/${value}` : null);
  const renderLabel = labelForResource[path];
  const options = selected.data ? [selected.data, ...(items.data ?? [])] : (items.data ?? []);
  const awaiting = value && !listed && !selected.data;

  return <div className="picker">
    <Field label={label} as="select" required={required} disabled={disabled} value={value}
      onChange={(event) => { onChange(event.target.value); setSearch(''); }}>
      <option value="">{disabled ? 'Seleccioná primero el cliente' : all ?? 'Seleccionar'}</option>
      {awaiting && <option value={value}>{selected.error ? 'Selección no disponible' : 'Cargando selección…'}</option>}
      {options.map((item) => <option key={item.id} value={item.id}>{renderLabel(item)}</option>)}
    </Field>
    {!disabled && <SearchField label={`Buscar en ${label.toLowerCase()}`} value={search}
      onChange={setSearch} placeholder={placeholder} />}
    {items.error && <span className="field-note" role="alert">{items.error.message}</span>}
    {items.pagination?.total > 30 && <span className="field-note">Afiná la búsqueda para ver más opciones.</span>}
    {items.data?.length === 0 && <span className="field-note">Sin opciones disponibles.</span>}
  </div>;
}

export function FormActions({ busy, submitLabel = 'Guardar cambios', onCancel }) {
  return <div className="form-actions">
    {onCancel && <button type="button" className="button" disabled={busy} onClick={onCancel}>Cancelar</button>}
    <button type="submit" className="button button--primary" disabled={busy}>
      {busy ? 'Guardando…' : submitLabel}
    </button>
  </div>;
}

export function onField(setValues, name) {
  return (event) => {
    const value = event.target.value;
    setValues((previous) => ({ ...previous, [name]: value }));
  };
}
