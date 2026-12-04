import nodemailer from 'nodemailer';

export function createMailer(smtp, frontendOrigin) {
  if (!smtp) return null;

  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    requireTLS: smtp.requireTLS && smtp.port !== 465,
    ...(smtp.user && { auth: { user: smtp.user, pass: smtp.password } }),
    connectionTimeout: 8000,
    greetingTimeout: 6000,
    socketTimeout: 12000,
  });

  let verifiedUntil = 0;
  let verificationCheck;

  return {
    async verify() {
      if (Date.now() < verifiedUntil) return;
      verificationCheck ??= transport.verify()
        .then(() => { verifiedUntil = Date.now() + 60_000; })
        .finally(() => { verificationCheck = undefined; });
      await verificationCheck;
    },

    async verification({ to, token }) {
      const url = new URL('/verificar-correo', frontendOrigin);
      url.hash = new URLSearchParams({ token }).toString();
      try {
        await transport.sendMail({
          from: smtp.from,
          to,
          subject: 'Verificá tu correo en TALLER PRO',
          text: `Abrí este enlace para verificar tu correo en TALLER PRO:\n\n${url}\n\nEl enlace vence en 24 horas. Si no solicitaste esta cuenta, podés ignorar el mensaje.`,
        });
      } catch (error) {
        verifiedUntil = 0;
        throw error;
      }
    },
  };
}
