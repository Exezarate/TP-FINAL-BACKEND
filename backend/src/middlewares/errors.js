import { HttpError } from '../utils/httpError.js';

const duplicates = {
  sku: 'El SKU ya está registrado.',
  serialNumber: 'El número de serie ya está registrado.',
  nameKey: 'Ya existe una categoría con ese nombre.',
  orderNumber: 'El número de orden ya está registrado.',
};

export function notFoundRoute(_req, _res, next) {
  next(new HttpError(404, 'ROUTE_NOT_FOUND', 'La ruta solicitada no existe.'));
}

export function handleError(error, _req, res, next) {
  if (res.headersSent) return next(error);

  let issue = error;
  if (error.code === 11000) {
    const key = Object.keys(error.keyPattern || {})[0];
    issue = new HttpError(409, 'DUPLICATE_RECORD', duplicates[key] || 'Ya existe un registro con esos datos.');
  } else if (error.name === 'ValidationError') {
    issue = new HttpError(422, 'VALIDATION_ERROR', 'Revisá los datos ingresados.');
  } else if (error.type === 'entity.parse.failed') {
    issue = new HttpError(400, 'INVALID_JSON', 'El contenido enviado no es JSON válido.');
  } else if (error.type === 'entity.too.large') {
    issue = new HttpError(413, 'BODY_TOO_LARGE', 'El contenido enviado supera el tamaño permitido.');
  }

  if (!(issue instanceof HttpError)) {
    console.error('Error inesperado en la API.', { name: error.name, code: error.code });
    issue = new HttpError(500, 'INTERNAL_ERROR', 'Ocurrió un error inesperado.');
  }
  return res.status(issue.status).json({
    error: { code: issue.code, message: issue.message, ...(issue.details && { details: issue.details }) },
  });
}
