export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function notFound(label) {
  return new HttpError(404, 'NOT_FOUND', `No se encontró ${label}.`);
}

export function conflict(code, message) {
  return new HttpError(409, code, message);
}

export function invalid(field, message) {
  return new HttpError(422, 'VALIDATION_ERROR', 'Revisá los datos ingresados.', { [field]: message });
}
