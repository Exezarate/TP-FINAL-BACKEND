import 'dotenv/config';
import { normalizeEmail } from '../utils/normalize.js';

function required(env, key) {
  const value = env[key]?.trim();
  if (!value) throw new Error(`Falta configurar ${key}.`);
  return value;
}

function port(value, key) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 65535) {
    throw new Error(`Revisá el puerto configurado en ${key}.`);
  }
  return number;
}

export function readConfig(env = process.env) {
  const jwtSecret = required(env, 'JWT_SECRET');
  if (Buffer.byteLength(jwtSecret) < 32) {
    throw new Error('JWT_SECRET debe tener al menos 32 bytes.');
  }

  const jwtExpiresIn = env.JWT_EXPIRES_IN || '1h';
  if (!/^[1-9]\d{0,4}(s|m|h|d)$/.test(jwtExpiresIn)) {
    throw new Error('JWT_EXPIRES_IN debe incluir una duración, por ejemplo 1h.');
  }

  const frontendUrl = new URL(required(env, 'FRONTEND_URL'));
  if (!['http:', 'https:'].includes(frontendUrl.protocol)) {
    throw new Error('FRONTEND_URL debe ser una URL HTTP o HTTPS.');
  }

  const emailHost = env.EMAIL_HOST?.trim();
  const emailFrom = env.EMAIL_FROM?.trim();
  const emailUser = env.EMAIL_USER?.trim();
  const emailPassword = emailHost?.toLowerCase() === 'smtp.gmail.com'
    ? env.EMAIL_PASSWORD?.replace(/\s+/g, '')
    : env.EMAIL_PASSWORD;
  const emailConfigured = emailHost && emailFrom && Boolean(emailUser) === Boolean(emailPassword);

  return {
    port: port(env.PORT || '3000', 'PORT'),
    mongodbUri: required(env, 'MONGODB_URI'),
    jwtSecret,
    jwtExpiresIn,
    frontendOrigin: frontendUrl.origin,
    workshopEmails: new Set((env.WORKSHOP_ALLOWED_EMAILS || '')
      .split(',').map(normalizeEmail).filter(Boolean)),
    trustProxy: env.RENDER === 'true' || env.VERCEL === '1' ? 1 : false,
    smtp: emailConfigured ? {
      host: emailHost,
      port: port(env.EMAIL_PORT || '587', 'EMAIL_PORT'),
      user: emailUser,
      password: emailPassword,
      from: emailFrom,
      requireTLS: env.NODE_ENV === 'production',
    } : null,
  };
}
