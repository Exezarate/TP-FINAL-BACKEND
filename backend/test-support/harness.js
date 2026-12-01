import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { SMTPServer } from 'smtp-server';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/database.js';
import { createMailer } from '../src/config/mailer.js';

export const testEmail = 'tecnico@example.test';
export const testPassword = 'Prueba Local 2026';
export const testSecret = 'local-integration-tests-only-taller-pro-secret';

export async function startHarness(frontendOrigin = 'http://localhost:5173') {
  const binaryCache = resolve('node_modules/.cache/mongodb');
  if (!process.env.MONGOMS_DOWNLOAD_DIR && existsSync(binaryCache)) {
    process.env.MONGOMS_DOWNLOAD_DIR = binaryCache;
  }

  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, ip: '127.0.0.1' },
  });
  const messages = [];
  const smtp = new SMTPServer({
    disabledCommands: ['AUTH', 'STARTTLS'],
    onData(stream, session, callback) {
      let raw = '';
      stream.setEncoding('utf8');
      stream.on('data', (part) => { raw += part; });
      stream.on('end', () => {
        messages.push({
          to: session.envelope.rcptTo[0].address,
          text: raw.replace(/=\r?\n/g, '').replace(/=3D/g, '='),
        });
        callback(null);
      });
    },
  });
  const config = {
    jwtSecret: testSecret,
    jwtExpiresIn: '1h',
    frontendOrigin,
    workshopEmails: new Set([testEmail]),
  };

  try {
    await connectDatabase(replSet.getUri('taller_pro_test'));
    await new Promise((resolve, reject) => {
      smtp.once('error', reject);
      smtp.listen(0, '127.0.0.1', resolve);
    });
    const smtpConfig = {
      host: '127.0.0.1',
      port: smtp.server.address().port,
      from: 'taller@example.test',
    };
    return {
      app: createApp({ config, mailer: createMailer(smtpConfig, frontendOrigin) }),
      messages,
      config,
      tokenFor(email) {
        const text = messages.findLast((message) => message.to === email)?.text;
        return text?.match(/#token=([\w-]{43})/)?.[1];
      },
      async close() {
        await new Promise((resolve) => smtp.close(resolve));
        await mongoose.disconnect();
        await replSet.stop();
      },
    };
  } catch (error) {
    if (smtp.server.listening) await new Promise((resolve) => smtp.close(resolve));
    await mongoose.disconnect();
    await replSet.stop();
    throw error;
  }
}
