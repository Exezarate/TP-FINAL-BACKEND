import { AlertCircle, Check, Inbox, LoaderCircle } from 'lucide-react';

export function Alert({ error, children, tone = 'error' }) {
  if (!error && !children) return null;
  const Icon = tone === 'success' ? Check : AlertCircle;
  return <div className={`alert alert--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
    <Icon size={19} aria-hidden="true" />
    <div>
      <div>{error?.message ?? children}</div>
      {error?.details && <ul>{Object.entries(error.details).map(([key, value]) => <li key={key}>{value}</li>)}</ul>}
    </div>
  </div>;
}

export function Loading({ children = 'Cargando…' }) {
  return <div className="feedback" role="status"><LoaderCircle className="spin" size={22} aria-hidden="true" /> {children}</div>;
}

export function Empty({ children = 'Todavía no hay registros.' }) {
  return <div className="feedback"><Inbox size={22} aria-hidden="true" /> {children}</div>;
}

export function QueryState({ query, children }) {
  if (query.loading) return <Loading />;
  if (query.error) return <Alert error={query.error} />;
  if (query.data == null) return null;
  return children(query.data);
}
