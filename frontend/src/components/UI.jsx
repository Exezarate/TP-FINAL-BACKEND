import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Empty, QueryState } from './Feedback.jsx';
import { movementLabels, numberLabel, statusLabels } from '../app/format.js';

export function PageHeader({ title, description, actions, back }) {
  return <header className="page-header">
    <div>
      {back && <Link to={back} className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Volver</Link>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {actions && <div className="page-actions">{actions}</div>}
  </header>;
}

export function Card({ title, actions, children, className = '' }) {
  return <section className={`card ${className}`}>
    {(title || actions) && <header className="card-header">
      {title && <h2>{title}</h2>}
      {actions && <div className="card-actions">{actions}</div>}
    </header>}
    {children}
  </section>;
}

export function Status({ value }) {
  return <span className={`status status--${value.toLowerCase()}`}>{statusLabels[value]}</span>;
}

export function MovementType({ value }) {
  return <span className={`status status--${value.toLowerCase()}`}>{movementLabels[value]}</span>;
}

export function StockStatus({ stock, minimumStock }) {
  const value = stock === 0 ? 'Agotado' : stock <= minimumStock ? 'Stock bajo' : 'Disponible';
  return <span className={`status ${stock === 0 ? 'status--cancelled' : stock <= minimumStock ? 'status--quote_pending' : 'status--delivered'}`}>{value}</span>;
}

export function DetailFields({ fields }) {
  return <dl className="details">
    {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value === '' || value == null ? '—' : value}</dd></div>)}
  </dl>;
}

export function Table({ columns, rows, empty }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return <div className="table-scroll" tabIndex={0} role="region" aria-label="Tabla de resultados">
    <table>
      <thead><tr>{columns.map(({ key, label }) => <th key={key ?? label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}>
        {columns.map(({ key, label, render }) => <td key={key ?? label}>{render ? render(row) : row[key] ?? '—'}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

export function PagedTable({ query, columns, onPage, empty }) {
  return <QueryState query={query}>{(rows) => <>
    <Table columns={columns} rows={rows} empty={empty} />
    {query.pagination?.total > 0 && <Pagination pagination={query.pagination} onPage={onPage} />}
  </>}</QueryState>;
}

function Pagination({ pagination: { page, totalPages, total }, onPage }) {
  return <div className="pagination">
    <span>{numberLabel(total)} {total === 1 ? 'resultado' : 'resultados'}</span>
    <div>
      <button className="button button--icon" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Página anterior"><ChevronLeft size={18} /></button>
      <span>Página {page} de {totalPages}</span>
      <button className="button button--icon" type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Página siguiente"><ChevronRight size={18} /></button>
    </div>
  </div>;
}
