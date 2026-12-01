import axios from 'axios';

const url = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '');

export const api = axios.create({ baseURL: url, timeout: 20000 });

export function apiError(error) {
  return error.response?.data?.error ?? {
    code: 'CONNECTION_ERROR',
    message: 'No se pudo conectar con el servidor. Volvé a intentar.',
  };
}

export async function saveResource(path, data, { method = 'post', idempotencyKey } = {}) {
  const response = await api.request({
    url: path,
    method,
    data,
    ...(idempotencyKey && { headers: { 'Idempotency-Key': idempotencyKey } }),
  });
  return response.data?.data;
}
