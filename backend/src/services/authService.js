import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { transaction } from '../repositories/shared.js';
import * as users from '../repositories/userRepository.js';
import { HttpError, invalid } from '../utils/httpError.js';
import { loadWorkshopExamples } from './exampleDataService.js';

const tokenHours = 24;
const jwtIssuer = 'taller-pro-api';
const jwtAudience = 'taller-pro-workshop';
const bcryptRounds = 12;
const dummyHash = bcrypt.hash(randomBytes(24).toString('hex'), bcryptRounds);

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function buildVerification() {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    record: {
      verificationTokenHash: hashToken(token),
      verificationTokenExpires: new Date(Date.now() + tokenHours * 60 * 60 * 1000),
    },
  };
}

export function createAuthService(config, mailer) {
  function profile(user) {
    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      isVerified: user.isVerified,
      canAccessWorkshop: user.isVerified,
      hasExampleData: user.exampleDataState === 'loaded',
      createdAt: user.createdAt,
    };
  }

  function mailUnavailable(error) {
    console.error('Falló el servicio de correo de verificación.', {
      code: error.code || 'MAIL_ERROR',
      responseCode: Number.isInteger(error.responseCode) ? error.responseCode : null,
    });
    return new HttpError(503, 'EMAIL_UNAVAILABLE', 'No pudimos enviar el correo de verificación. Volvé a intentar.');
  }

  async function requireVerificationMail() {
    if (!mailer) {
      throw new HttpError(503, 'EMAIL_UNAVAILABLE', 'El correo de verificación todavía no está configurado.');
    }
    try {
      await mailer.verify();
    } catch (error) {
      throw mailUnavailable(error);
    }
  }

  async function sendVerification(to, token) {
    try {
      await mailer.verification({ to, token });
    } catch (error) {
      throw mailUnavailable(error);
    }
  }

  return {
    workshopFor(user) {
      return config.workshopEmails.has(user.email) ? null : user.id;
    },

    async register({ name, email, password, confirmPassword, includeExampleData }) {
      if (password !== confirmPassword) {
        throw invalid('confirmPassword', 'Las contraseñas deben coincidir.');
      }
      await requireVerificationMail();
      if (await users.findUserByEmail(email)) return;
      const verification = buildVerification();
      const passwordHash = await bcrypt.hash(password, bcryptRounds);
      try {
        await users.createUser({
          name, email, password: passwordHash, ...verification.record,
          ...(includeExampleData && !config.workshopEmails.has(email) && { exampleDataState: 'requested' }),
        });
      } catch (error) {
        if (error.code === 11000 && error.keyPattern?.email) return;
        throw error;
      }
      await sendVerification(email, verification.token);
    },

    async resend(email) {
      await requireVerificationMail();
      const verification = buildVerification();
      if (await users.rotateToken(email, verification.record)) {
        await sendVerification(email, verification.token);
      }
    },

    async verify(token) {
      const tokenHash = hashToken(token);
      await transaction(async (session) => {
        const user = await users.verifyUser(tokenHash, new Date(), session);
        if (!user) throw invalid('token', 'El enlace de verificación es inválido, venció o ya fue usado.');
        if (user.exampleDataState === 'requested' && !config.workshopEmails.has(user.email)) {
          await loadWorkshopExamples(String(user._id), session);
        }
      });
    },

    async login({ email, password }) {
      const user = await users.findUserForLogin(email);
      const matches = await bcrypt.compare(password, user?.password ?? await dummyHash);
      if (!user || !matches) {
        throw new HttpError(401, 'INVALID_CREDENTIALS', 'El correo o la contraseña son incorrectos.');
      }
      if (!user.isVerified) {
        throw new HttpError(403, 'EMAIL_NOT_VERIFIED', 'Verificá tu correo para iniciar sesión.');
      }
      const token = jwt.sign({}, config.jwtSecret, {
        algorithm: 'HS256',
        subject: String(user._id),
        issuer: jwtIssuer,
        audience: jwtAudience,
        expiresIn: config.jwtExpiresIn,
      });
      return { token, user: profile(user) };
    },

    async authenticate(token) {
      let payload;
      try {
        payload = jwt.verify(token, config.jwtSecret, {
          algorithms: ['HS256'], issuer: jwtIssuer, audience: jwtAudience,
        });
      } catch {
        throw new HttpError(401, 'INVALID_TOKEN', 'La sesión es inválida o venció.');
      }
      if (typeof payload.sub !== 'string' || !/^[a-f0-9]{24}$/.test(payload.sub)) {
        throw new HttpError(401, 'INVALID_TOKEN', 'La sesión es inválida o venció.');
      }
      const user = await users.findUserById(payload.sub);
      if (!user) throw new HttpError(401, 'INVALID_TOKEN', 'No se encontró el usuario de la sesión.');
      if (!user.isVerified) throw new HttpError(403, 'EMAIL_NOT_VERIFIED', 'Verificá tu correo para continuar.');
      return profile(user);
    },
  };
}
