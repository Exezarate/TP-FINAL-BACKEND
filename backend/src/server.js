import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { readConfig } from './config/env.js';
import { createMailer } from './config/mailer.js';
import { initializeGeneralWorkshop } from './services/exampleDataService.js';

try {
  const config = readConfig();
  await connectDatabase(config.mongodbUri);
  await initializeGeneralWorkshop();
  const mailer = createMailer(config.smtp, config.frontendOrigin);
  const server = createApp({ config, mailer }).listen(config.port, '0.0.0.0', () => {
    console.log(`TALLER PRO API escuchando en el puerto ${config.port}.`);
  });
  function shutdown() {
    server.close(async () => {
      await mongoose.disconnect();
      process.exitCode = 0;
    });
  }
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
} catch (error) {
  console.error('No se pudo iniciar TALLER PRO.', {
    type: error.name,
    reason: error.name === 'Error' ? error.message : undefined,
  });
  await mongoose.disconnect();
  process.exitCode = 1;
}
