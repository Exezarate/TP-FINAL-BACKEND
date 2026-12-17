import express from 'express';
import { createApp } from './src/app.js';
import { connectDatabase } from './src/config/database.js';
import { readConfig } from './src/config/env.js';
import { createMailer } from './src/config/mailer.js';
import { initializeGeneralWorkshop } from './src/services/exampleDataService.js';

const server = express();
server.disable('x-powered-by');

let config;
let application;
let connection;

try {
  config = readConfig();
  const mailer = createMailer(config.smtp, config.frontendOrigin);
  application = createApp({ config, mailer });
} catch (error) {
  console.error('La API no está configurada.', { name: error.name, code: error.code });
}

function unavailable(request, response) {
  response.set('Cache-Control', 'no-store');
  if (request.path === '/api/health') {
    return response.status(503).json({ data: { ready: false } });
  }
  return response.status(503).json({
    error: { code: 'SERVICE_UNAVAILABLE', message: 'La API del taller no está disponible en este momento.' },
  });
}

server.use(async (request, response) => {
  if (!application) return unavailable(request, response);

  connection ??= connectDatabase(config.mongodbUri)
    .then(initializeGeneralWorkshop)
    .catch((error) => {
      connection = undefined;
      throw error;
    });
  try {
    await connection;
  } catch (error) {
    console.error('No se pudo conectar a MongoDB.', { name: error.name, code: error.code });
    return unavailable(request, response);
  }

  return application(request, response);
});

export default server;
