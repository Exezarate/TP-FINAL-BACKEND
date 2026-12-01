import { useRef, useState } from 'react';
import { apiError, saveResource } from './client.js';

export function useMutation() {
  const [state, setState] = useState({ busy: false, error: null });
  const pending = useRef(false);
  const attempt = useRef(null);

  async function submit(path, payload, { method, stock = false } = {}) {
    if (pending.current) return { ok: false };
    pending.current = true;
    setState({ busy: true, error: null });

    try {
      let idempotencyKey;
      if (stock) {
        const signature = JSON.stringify([path, payload]);
        if (attempt.current?.signature !== signature) {
          attempt.current = { signature, key: globalThis.crypto.randomUUID() };
        }
        idempotencyKey = attempt.current.key;
      }
      const data = await saveResource(path, payload, { method, idempotencyKey });
      attempt.current = null;
      setState({ busy: false, error: null });
      return { ok: true, data };
    } catch (error) {
      const problem = apiError(error);
      setState({ busy: false, error: problem });
      return { ok: false, error: problem };
    } finally {
      pending.current = false;
    }
  }

  return { ...state, submit };
}
