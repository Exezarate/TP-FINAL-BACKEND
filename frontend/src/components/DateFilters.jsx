import { Field } from './Forms.jsx';

export function DateFilters({ filters }) {
  const from = filters.read('from');
  const to = filters.read('to');
  return <>
    <Field label="Desde" type="date" value={from} max={to || undefined}
      onChange={(event) => filters.update('from', event.target.value)} />
    <Field label="Hasta" type="date" value={to} min={from || undefined}
      onChange={(event) => filters.update('to', event.target.value)} />
  </>;
}
