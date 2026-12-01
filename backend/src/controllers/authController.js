import { send } from './respond.js';

const accepted = 'Si corresponde, vas a recibir un enlace de verificación. Revisá tu bandeja de entrada.';

export function authController(auth) {
  return {
    async register(req, res) {
      await auth.register(req.input);
      send(res, { message: accepted }, 202);
    },
    async verify(req, res) {
      await auth.verify(req.input.token);
      send(res, { isVerified: true, message: 'Tu correo ya está verificado.' });
    },
    async resend(req, res) {
      await auth.resend(req.input.email);
      send(res, { message: accepted }, 202);
    },
    async login(req, res) {
      send(res, await auth.login(req.input));
    },
    me(req, res) {
      send(res, req.user);
    },
  };
}
