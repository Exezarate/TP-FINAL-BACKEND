import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authController } from '../controllers/authController.js';
import { requireAuth } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';
import { bodyFields } from '../validators/schemas.js';

const limited = { error: { code: 'RATE_LIMIT', message: 'Demasiadas solicitudes. Volvé a intentar en unos minutos.' } };

export function authRoutes(auth) {
  const router = Router();
  const controller = authController(auth);
  const perIp = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, message: limited, standardHeaders: 'draft-8' });
  const perEmail = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => req.input.email,
    message: limited,
    standardHeaders: 'draft-8',
  });

  router.post('/register', perIp, validateBody(bodyFields.register), perEmail, controller.register);
  router.post('/verify-email', perIp, validateBody(bodyFields.verifyEmail), controller.verify);
  router.post('/resend-verification', perIp, validateBody(bodyFields.resendVerification), perEmail, controller.resend);
  router.post('/login', perIp, validateBody(bodyFields.login), perEmail, controller.login);
  router.get('/me', requireAuth(auth), controller.me);
  return router;
}
