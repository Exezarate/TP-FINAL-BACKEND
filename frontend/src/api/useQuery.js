import { useEffect, useState } from 'react';
import { api, apiError } from './client.js';

export function useQuery(path, params = {}, revision = 0) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value != null)).toString();
  const url = path ? `${path}${query ? `?${query}` : ''}` : null;
  const key = url ? `${url}|${revision}` : null;
  const [state, setState] = useState({ key: null });

  useEffect(() => {
    if (!url) return undefined;
    const abort = new AbortController();
    api.get(url, { signal: abort.signal }).then(
      ({ data }) => {
        if (!abort.signal.aborted) setState({ key, ...data, error: null });
      },
      (error) => {
        if (!abort.signal.aborted) setState({ key, error: apiError(error) });
      },
    );
    return () => abort.abort();
  }, [url, key]);

  if (!key) return { loading: false };
  return state.key === key ? { ...state, loading: false } : { loading: true };
}
