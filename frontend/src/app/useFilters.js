import { useSearchParams } from 'react-router-dom';

export function useFilters() {
  const [params, setParams] = useSearchParams();
  const read = (name) => params.get(name) ?? '';
  function update(name, value) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(name, value);
      else next.delete(name);
      if (name !== 'page') next.delete('page');
      return next;
    }, { replace: name !== 'page' });
  }
  return { read, update, page: Number(read('page')) || 1, clear: () => setParams({}) };
}
