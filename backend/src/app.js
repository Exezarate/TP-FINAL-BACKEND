import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { requireAuth, requireWorkshop } from './middlewares/auth.js';
import { handleError, notFoundRoute } from './middlewares/errors.js';
import { authRoutes } from './routes/authRoutes.js';
import { operationalRoutes } from './routes/operationalRoutes.js';
import { createAuthService } from './services/authService.js';

export function createApp({ config, mailer }) {
  const app = express();
  const auth = createAuthService(config, mailer);

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy ?? false);
  app.use(helmet());
  app.use(cors({
    origin: (origin, callback) => callback(null, origin === config.frontendOrigin),
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  }));
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ data: { ready } });
  });

  app.use('/api/auth', authRoutes(auth));
  app.use('/api', requireAuth(auth), requireWorkshop, operationalRoutes());
  app.use(notFoundRoute);
  app.use(handleError);
  return app;
}
