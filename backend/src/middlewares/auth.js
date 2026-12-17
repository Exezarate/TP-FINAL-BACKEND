import { generalWorkshop } from '../repositories/shared.js';
import { HttpError } from '../utils/httpError.js';

export function requireAuth(auth) {
  return async (req, _res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') || '');
    if (!match) throw new HttpError(401, 'AUTH_REQUIRED', 'Iniciá sesión para continuar.');
    req.user = await auth.authenticate(match[1]);
    req.workshop = generalWorkshop;
    next();
  };
}
