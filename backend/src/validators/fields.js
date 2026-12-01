import { HttpError, invalid } from '../utils/httpError.js';
import { normalizeCode, normalizeEmail } from '../utils/normalize.js';

const objectIdPattern = /^[a-f\d]{24}$/i;

export function parseId(value) {
  if (typeof value !== 'string' || !objectIdPattern.test(value)) {
    throw new HttpError(400, 'INVALID_ID', 'El identificador ingresado es inválido.');
  }
  return value.toLowerCase();
}

export function validate(raw, fields) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new HttpError(400, 'INVALID_BODY', 'El contenido enviado debe ser un objeto.');
  }
  const unknown = Object.keys(raw).find((key) => !Object.hasOwn(fields, key));
  if (unknown) {
    throw new HttpError(422, 'UNKNOWN_FIELD', 'La solicitud incluye un campo no permitido.');
  }
  return Object.fromEntries(Object.entries(fields).map(([name, read]) => [name, read(raw[name], name)]));
}

export function text({ max = 200, required = true, transform = (value) => value } = {}) {
  return (value, name) => {
    if (!required && (value == null || (typeof value === 'string' && !value.trim()))) {
      return undefined;
    }
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
      throw invalid(name, `Ingresá un texto de hasta ${max} caracteres.`);
    }
    return transform(value.trim());
  };
}

export function email({ required = true } = {}) {
  const read = text({ max: 254, required, transform: normalizeEmail });
  return (value, name) => {
    const result = read(value, name);
    if (result && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) {
      throw invalid(name, 'Ingresá un correo electrónico válido.');
    }
    return result;
  };
}

export function password({ registration = false } = {}) {
  return (value, name) => {
    if (typeof value !== 'string' || !value.length || Buffer.byteLength(value) > 72 ||
        (registration && (value.trim().length < 10 || Buffer.byteLength(value) < 10))) {
      throw invalid(name, registration
        ? 'Ingresá una contraseña de al menos 10 caracteres y hasta 72 bytes.'
        : 'Ingresá una contraseña válida.');
    }
    return value;
  };
}

export function id({ required = true } = {}) {
  return (value, name) => {
    if (value === undefined && !required) return undefined;
    if (typeof value !== 'string' || !objectIdPattern.test(value)) {
      throw invalid(name, 'Seleccioná un identificador válido.');
    }
    return value.toLowerCase();
  };
}

export function integer({ min = 0, max = Number.MAX_SAFE_INTEGER, query = false, fallback } = {}) {
  return (value, name) => {
    if (value === undefined && fallback !== undefined) return fallback;
    const result = query && typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
    if (!Number.isSafeInteger(result) || result < min || result > max) {
      throw invalid(name, `Ingresá un número entero entre ${min} y ${max}.`);
    }
    return result;
  };
}

export function money({ required = true } = {}) {
  return (value, name) => {
    if (!required && value == null) return null;
    if (typeof value !== 'string' || !/^\d{1,12}(?:\.\d{1,2})?$/.test(value)) {
      throw invalid(name, 'Ingresá un importe no negativo con hasta dos decimales.');
    }
    const [whole, fraction = ''] = value.split('.');
    return `${BigInt(whole)}.${fraction.padEnd(2, '0')}`;
  };
}

export function oneOf(choices, { required = true } = {}) {
  return (value, name) => {
    if (!required && value === undefined) return undefined;
    if (!choices.includes(value)) throw invalid(name, 'Seleccioná una opción válida.');
    return value;
  };
}

export function date(value, name) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw invalid(name, 'Ingresá una fecha ISO 8601 con zona horaria.');
  }
  const result = new Date(value);
  if (!Number.isFinite(result.valueOf())) throw invalid(name, 'Ingresá una fecha válida.');
  return result;
}

export const optionalText = (max) => text({ max, required: false });
export const code = (required = true) => text({ max: 100, required, transform: normalizeCode });
