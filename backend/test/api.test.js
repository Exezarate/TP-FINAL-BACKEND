import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { startHarness, testEmail, testPassword, testSecret } from '../test-support/harness.js';

let harness;
let http;
let accessToken;
let operatorId;
let sequence = 0;
let keySequence = 0;

before(async () => {
  harness = await startHarness();
  http = request(harness.app);
});

after(async () => {
  await harness?.close();
});

const account = (email) => ({ email, name: 'Técnico de prueba', password: testPassword, confirmPassword: testPassword });
const authorized = (method, path) => http[method](`/api${path}`).set('Authorization', `Bearer ${accessToken}`);
const movementKey = () => `operacion-prueba-${++keySequence}`;
const stock = (data, key = movementKey()) => authorized('post', '/stock-movements').set('Idempotency-Key', key).send(data);

async function create(path, data) {
  const response = await authorized('post', path).send(data).expect(201);
  return response.body.data;
}

async function setup() {
  const code = ++sequence;
  const customer = await create('/customers', { name: `Cliente ${code}`, phone: '555-0123' });
  const category = await create('/categories', { name: `Categoría ${code}` });
  const device = await create('/devices', { customerId: customer.id, type: 'Notebook', brand: 'Marca', model: 'Modelo' });
  const productInput = { name: `Batería ${code}`, categoryId: category.id, sku: `BAT-${code}`, purchasePrice: '100.2', salePrice: '200', minimumStock: 2 };
  const product = await create('/products', productInput);
  return { customer, category, device, product, productInput };
}

test('registro, SMTP, reenvío, vencimiento y JWT con acceso operativo', async () => {
  await http.get('/api/health').expect(200);
  await http.get('/api/dashboard').expect(401);
  await http.post('/api/auth/register').send({ ...account(testEmail), role: 'admin' }).expect(422);
  await http.post('/api/auth/register').send({ ...account(testEmail), confirmPassword: 'Contraseña diferente' }).expect(422);
  await http.post('/api/auth/register').send(account(testEmail.toUpperCase())).expect(202);
  const first = harness.tokenFor(testEmail);
  assert.ok(first, 'Nodemailer entregó el enlace al servidor SMTP de pruebas.');

  const pending = await User.findOne({ email: testEmail }).select('+password +verificationTokenHash').lean();
  assert.notEqual(pending.password, testPassword);
  assert.notEqual(pending.verificationTokenHash, first);
  await http.post('/api/auth/register').send(account(testEmail)).expect(202);
  assert.equal(harness.messages.filter(({ to }) => to === testEmail).length, 1);
  await http.post('/api/auth/login').send({ email: testEmail, password: testPassword }).expect(403);

  await User.updateOne({ email: testEmail }, { verificationTokenExpires: new Date(Date.now() - 1000) });
  await http.post('/api/auth/verify-email').send({ token: first }).expect(422);
  await http.post('/api/auth/resend-verification').send({ email: testEmail }).expect(202);
  const current = harness.tokenFor(testEmail);
  assert.notEqual(current, first);
  await http.post('/api/auth/verify-email').send({ token: first }).expect(422);
  await http.post('/api/auth/verify-email').send({ token: current }).expect(200);
  await http.post('/api/auth/verify-email').send({ token: current }).expect(422);
  const verified = await User.findOne({ email: testEmail }).select('+verificationTokenHash +verificationTokenExpires').lean();
  assert.equal(verified.verificationTokenHash, undefined);
  assert.equal(verified.verificationTokenExpires, undefined);

  await http.post('/api/auth/login').send({ email: testEmail, password: 'Contraseña incorrecta' }).expect(401);
  const login = await http.post('/api/auth/login').send({ email: testEmail, password: testPassword }).expect(200);
  const { token, user } = login.body.data;
  accessToken = token;
  operatorId = user.id;
  assert.equal(user.canAccessWorkshop, true);
  assert.equal(user.password, undefined);
  assert.equal(user.verificationTokenHash, undefined);
  const me = await authorized('get', '/auth/me').expect(200);
  assert.equal(me.body.data.email, testEmail);

  const expired = jwt.sign({}, testSecret, {
    subject: operatorId, issuer: 'taller-pro-api', audience: 'taller-pro-workshop', expiresIn: -1,
  });
  await http.get('/api/auth/me').set('Authorization', `Bearer ${expired}`).expect(401);
  await http.get('/api/dashboard').set('Authorization', 'Bearer invalido').expect(401);
  await http.options('/api/repairs').set('Origin', harness.config.frontendOrigin)
    .set('Access-Control-Request-Method', 'GET')
    .expect('Access-Control-Allow-Origin', harness.config.frontendOrigin).expect(204);
  const blockedOrigin = await http.get('/api/health').set('Origin', 'https://otro.example.test').expect(200);
  assert.equal(blockedOrigin.headers['access-control-allow-origin'], undefined);
});


test('CRUD del catálogo, búsquedas, unicidad y protección de referencias', async () => {
  const { customer, category, device, product, productInput } = await setup();
  assert.equal(product.purchasePrice, '100.20');
  assert.equal(product.stock, 0);
  await authorized('get', '/customers/no-es-id').expect(400);
  await authorized('post', '/customers').send({ name: 'Sin contacto' }).expect(422);
  await authorized('put', `/customers/${customer.id}`).send({ name: 'Cliente actualizado', email: 'contacto@example.test' }).expect(200);
  const customers = await authorized('get', '/customers').query({ q: 'contacto@', limit: 1 }).expect(200);
  assert.equal(customers.body.data[0].id, customer.id);
  assert.equal(customers.body.pagination.total, 1);
  const profile = await authorized('get', `/customers/${customer.id}`).expect(200);
  assert.equal(profile.body.data.repairCount, 0);
  assert.equal(profile.body.data.phone, undefined);
  await authorized('delete', `/customers/${customer.id}`).expect(409);

  await authorized('get', `/categories/${category.id}`).expect(200);
  await authorized('post', '/categories').send({ name: category.name.toUpperCase().normalize('NFD').replace(/\p{Diacritic}/gu, '') }).expect(409);
  await authorized('put', `/categories/${category.id}`).send({ name: 'Repuestos de notebook' }).expect(200);
  await authorized('delete', `/categories/${category.id}`).expect(409);

  await authorized('get', `/devices/${device.id}`).expect(200);
  await authorized('get', '/devices').query({ customer: customer.id }).expect(200);
  await authorized('post', '/devices').send({ customerId: '000000000000000000000001', type: 'Notebook', brand: 'Marca', model: 'Modelo' }).expect(422);
  const deviceInput = { customerId: customer.id, type: 'Notebook', brand: 'Marca', model: 'Otro modelo', serialNumber: ' AbC-1 ' };
  await authorized('put', `/devices/${device.id}`).send(deviceInput).expect(200);
  await authorized('post', '/devices').send({ ...deviceInput, serialNumber: 'abc-1' }).expect(409);
  const secondDevice = await create('/devices', { ...deviceInput, serialNumber: '' });
  const thirdDevice = await create('/devices', { ...deviceInput, serialNumber: '' });
  await authorized('delete', `/devices/${secondDevice.id}`).expect(204);
  await authorized('delete', `/devices/${thirdDevice.id}`).expect(204);
  await authorized('delete', `/devices/${device.id}`).expect(204);
  await authorized('delete', `/customers/${customer.id}`).expect(204);

  await authorized('post', '/products').send({ ...productInput, sku: product.sku.toLowerCase() }).expect(409);
  await authorized('put', `/products/${product.id}`).send({ ...productInput, stock: 2 }).expect(422);
  await authorized('put', `/products/${product.id}`).send({ ...productInput, salePrice: '250.00' }).expect(200);
  const { body } = await authorized('get', '/products').query({ q: product.sku, stock: 'out' }).expect(200);
  assert.equal(body.data[0].salePrice, '250.00');
  await authorized('get', `/products/${product.id}`).expect(200);
  await authorized('delete', `/products/${product.id}`).expect(204);
  await authorized('delete', `/categories/${category.id}`).expect(204);
});

test('flujo de reparación con presupuesto, historial, repuestos y dashboard', async () => {
  const { customer, category, device, product } = await setup();
  const other = await create('/customers', { name: 'Otro titular', phone: '555-0124' });
  const intake = { customerId: customer.id, deviceId: device.id, categoryId: category.id, problemDescription: 'No enciende.' };
  await authorized('post', '/repairs').send({ ...intake, customerId: other.id }).expect(422);
  const [order, cancelled] = await Promise.all([create('/repairs', intake), create('/repairs', intake)]);
  assert.match(order.orderNumber, /^TP-\d{6,}$/);
  assert.notEqual(order.orderNumber, cancelled.orderNumber);
  assert.equal(order.status, 'RECEIVED');
  assert.equal(order.createdBy, operatorId);
  await authorized('put', `/devices/${device.id}`).send({
    customerId: other.id, type: 'Notebook', brand: 'Marca', model: 'Modelo',
  }).expect(409);
  await authorized('delete', `/devices/${device.id}`).expect(409);
  const status = (expectedStatus, next, more = {}, id = order.id) =>
    authorized('patch', `/repairs/${id}/status`).send({ expectedStatus, status: next, ...more });
  const patch = { categoryId: category.id, problemDescription: 'No enciende.', diagnosis: 'Batería dañada.' };

  await status('RECEIVED', 'DELIVERED').expect(409);
  await status('RECEIVED', 'IN_DIAGNOSIS').expect(200);
  await status('RECEIVED', 'IN_DIAGNOSIS').expect(409);
  await status('IN_DIAGNOSIS', 'QUOTE_PENDING').expect(200);
  await status('QUOTE_PENDING', 'IN_REPAIR').expect(422);
  await authorized('put', `/repairs/${order.id}`).send({ ...patch, estimatedCost: '0' }).expect(200);
  await status('QUOTE_PENDING', 'IN_REPAIR').expect(200);
  await stock({ productId: product.id, type: 'ENTRY', quantity: 3, reason: 'Inventario inicial' }).expect(201);
  const part = { productId: product.id, quantity: 2, reason: 'Batería de reemplazo' };
  const partKey = movementKey();
  const addPart = () => authorized('post', `/repairs/${order.id}/parts`).set('Idempotency-Key', partKey).send(part);
  const applied = await addPart().expect(201);
  const replay = await addPart().expect(200);
  assert.equal(replay.body.data.id, applied.body.data.id);
  assert.equal(applied.body.data.newStock, 1);
  assert.equal(applied.body.data.repairOrder, order.id);
  assert.equal(applied.body.data.user, operatorId);
  assert.equal(applied.body.data.idempotencyKey, undefined);
  const item = await authorized('get', `/stock-movements/${applied.body.data.id}`).expect(200);
  assert.equal(item.body.data.repairOrder.id, order.id);
  assert.equal(item.body.data.previousStock, 3);

  await status('IN_REPAIR', 'REPAIR_COMPLETED').expect(422);
  await authorized('put', `/repairs/${order.id}`).send({ ...patch, estimatedCost: '0', finalCost: '0' }).expect(200);
  await status('IN_REPAIR', 'REPAIR_COMPLETED').expect(200);
  await status('REPAIR_COMPLETED', 'DELIVERED').expect(200);
  await status('DELIVERED', 'IN_REPAIR').expect(409);
  await authorized('put', `/repairs/${order.id}`).send(patch).expect(409);
  await authorized('delete', `/repairs/${order.id}`).expect(404);
  await status('RECEIVED', 'CANCELLED', {}, cancelled.id).expect(422);
  await status('RECEIVED', 'CANCELLED', { reason: 'Cliente retiró el equipo.' }, cancelled.id).expect(200);
  await status('CANCELLED', 'IN_DIAGNOSIS', {}, cancelled.id).expect(409);
  await authorized('post', `/repairs/${order.id}/parts`).set('Idempotency-Key', movementKey()).send(part).expect(409);

  const { body: detail } = await authorized('get', `/repairs/${order.id}`).expect(200);
  assert.equal(detail.data.customer.id, customer.id);
  assert.equal(detail.data.finalCost, '0.00');
  const { body: history } = await authorized('get', `/repairs/${order.id}/history`).expect(200);
  assert.deepEqual(history.data.map(({ to }) => to), [
    'RECEIVED', 'IN_DIAGNOSIS', 'QUOTE_PENDING', 'IN_REPAIR', 'REPAIR_COMPLETED', 'DELIVERED',
  ]);
  assert.equal(history.data[0].from, null);
  assert.equal(history.data[0].changedBy.id, operatorId);

  const orders = await authorized('get', '/repairs').query({
    orderNumber: order.orderNumber.toLowerCase(), customer: customer.id, status: 'DELIVERED',
    from: '2020-01-01T00:00:00Z', to: '2100-01-01T00:00:00Z',
  }).expect(200);
  assert.equal(orders.body.pagination.total, 1);
  const dashboard = await authorized('get', '/dashboard').expect(200);
  assert.equal(dashboard.body.data.metrics.completedOrders, 1);
  assert.equal(dashboard.body.data.ordersByStatus.CANCELLED, 1);
  assert.equal(dashboard.body.data.recentOrders.length, 2);
  assert.ok(dashboard.body.data.metrics.lowStockProducts >= 1);
  const profile = await authorized('get', `/customers/${customer.id}`).expect(200);
  assert.equal(profile.body.data.repairCount, 1);
});

test('salidas concurrentes, ajustes, idempotencia y rollback con MongoDB', async () => {
  const { product } = await setup();
  const opening = { productId: product.id, type: 'ENTRY', quantity: 3, reason: 'Saldo inicial' };
  const key = movementKey();
  const [first, duplicate] = await Promise.all([stock(opening, key), stock(opening, key)]);
  assert.deepEqual([first.status, duplicate.status].sort(), [200, 201]);
  await stock({ ...opening, quantity: 4 }, key).expect(409);
  await stock({ ...opening, quantity: -1 }).expect(422);
  await stock({ ...opening, quantity: 0 }).expect(422);
  await authorized('post', '/stock-movements').send(opening).expect(400);

  const exit = { productId: product.id, type: 'EXIT', quantity: 2, reason: 'Salida concurrente' };
  const results = await Promise.all([stock(exit), stock(exit)]);
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
  const available = await authorized('get', `/products/${product.id}`).expect(200);
  assert.equal(available.body.data.stock, 1);

  const db = mongoose.connection.db;
  await db.command({ collMod: 'stockmovements', validator: { reason: { $ne: 'Rechazado por MongoDB' } } });
  try {
    await stock({ ...opening, reason: 'Rechazado por MongoDB' }).expect(500);
    const afterFailure = await authorized('get', `/products/${product.id}`).expect(200);
    assert.equal(afterFailure.body.data.stock, 1);
  } finally {
    await db.command({ collMod: 'stockmovements', validator: {} });
  }
  const zero = await stock({ productId: product.id, type: 'ADJUSTMENT', quantity: 0, reason: 'Conteo físico' }).expect(201);
  assert.equal(zero.body.data.previousStock, 1);
  assert.equal(zero.body.data.newStock, 0);
  const movements = await authorized('get', '/stock-movements').query({ product: product.id, limit: 1, page: 2 }).expect(200);
  assert.equal(movements.body.pagination.total, 3);
  assert.equal(movements.body.data.length, 1);
  await authorized('delete', `/products/${product.id}`).expect(409);
});

test('baja de cliente y alta de dispositivo concurrentes conservan sus referencias', async () => {
  const customer = await create('/customers', { name: 'Cliente concurrente', phone: '555-0100' });
  const [removed, linked] = await Promise.all([
    authorized('delete', `/customers/${customer.id}`),
    authorized('post', '/devices').send({ customerId: customer.id, type: 'Celular', brand: 'Marca', model: 'Modelo' }),
  ]);
  assert.ok(
    (removed.status === 204 && linked.status === 422) ||
    (removed.status === 409 && linked.status === 201),
    `DELETE ${removed.status}, POST ${linked.status}`,
  );
});

test('la cancelación concurrente con un repuesto preserva stock e historial', async () => {
  const { customer, category, device, product } = await setup();
  const order = await create('/repairs', {
    customerId: customer.id,
    deviceId: device.id,
    categoryId: category.id,
    problemDescription: 'Falla al encender',
    estimatedCost: '200.00',
  });
  const statusPath = `/repairs/${order.id}/status`;
  for (const [expectedStatus, status] of [
    ['RECEIVED', 'IN_DIAGNOSIS'],
    ['IN_DIAGNOSIS', 'QUOTE_PENDING'],
    ['QUOTE_PENDING', 'IN_REPAIR'],
  ]) {
    await authorized('patch', statusPath).send({ expectedStatus, status }).expect(200);
  }
  await stock({ productId: product.id, type: 'ENTRY', quantity: 1, reason: 'Saldo inicial' }).expect(201);
  const [part, cancellation] = await Promise.all([
    authorized('post', `/repairs/${order.id}/parts`).set('Idempotency-Key', movementKey()).send({
      productId: product.id, quantity: 1, reason: 'Repuesto instalado',
    }),
    authorized('patch', statusPath).send({ expectedStatus: 'IN_REPAIR', status: 'CANCELLED', reason: 'Cliente canceló' }),
  ]);
  assert.equal(cancellation.status, 200);
  assert.ok([201, 409].includes(part.status));
  const linked = await authorized('get', '/stock-movements').query({ repairOrder: order.id }).expect(200);
  const available = await authorized('get', `/products/${product.id}`).expect(200);
  const consumed = part.status === 201 ? 1 : 0;
  assert.equal(linked.body.pagination.total, consumed);
  assert.equal(available.body.data.stock, 1 - consumed);
});

test('la API sigue disponible sin SMTP y el registro no crea cuentas pendientes', async () => {
  const apiWithoutMail = request(createApp({ config: harness.config, mailer: null }));
  const email = 'sin-smtp@example.test';
  await apiWithoutMail.get('/api/health').expect(200, { data: { ready: true } });
  const registered = await apiWithoutMail.post('/api/auth/register').send(account(email)).expect(503);
  assert.equal(registered.body.error.code, 'EMAIL_UNAVAILABLE');
  const resent = await apiWithoutMail.post('/api/auth/resend-verification').send({ email }).expect(503);
  assert.equal(resent.body.error.code, 'EMAIL_UNAVAILABLE');
  assert.equal(await User.exists({ email }), null);
});

test('acepta la clave de aplicación de Gmail con espacios y comprueba la conexión SMTP', async () => {
  const env = {
    MONGODB_URI: 'mongodb://127.0.0.1:27017/taller_pro_test',
    JWT_SECRET: testSecret,
    FRONTEND_URL: harness.config.frontendOrigin,
    EMAIL_HOST: 'smtp.gmail.com',
    EMAIL_FROM: testEmail,
    EMAIL_USER: testEmail,
    EMAIL_PASSWORD: 'abcd efgh ijkl mnop',
  };
  assert.equal(readConfig(env).smtp.password, 'abcdefghijklmnop');
  assert.equal(readConfig({ ...env, EMAIL_HOST: 'smtp.example.test' }).smtp.password, env.EMAIL_PASSWORD);
  const email = 'smtp-rechazado@example.test';
  const unauthorizedMail = {
    async verify() {
      throw Object.assign(new Error('Credenciales SMTP rechazadas'), { code: 'EAUTH', responseCode: 535 });
    },
  };
  const client = request(createApp({ config: harness.config, mailer: unauthorizedMail }));
  const result = await client.post('/api/auth/register').send(account(email)).expect(503);
  assert.equal(result.body.error.code, 'EMAIL_UNAVAILABLE');
  assert.equal(await User.exists({ email }), null);
});

test('una cuenta verificada usa un taller propio y sus registros quedan aislados', async () => {
  const legacy = await setup();
  const legacyOrder = await create('/repairs', {
    customerId: legacy.customer.id, deviceId: legacy.device.id, categoryId: legacy.category.id,
    problemDescription: 'Orden del taller anterior',
  });
  await stock({ productId: legacy.product.id, type: 'ENTRY', quantity: 3, reason: 'Inventario del taller anterior' }).expect(201);
  const legacyDeviceInput = {
    customerId: legacy.customer.id, type: 'Notebook', brand: 'Marca', model: 'Modelo', serialNumber: 'SERIE-1',
  };
  await authorized('put', `/devices/${legacy.device.id}`).send(legacyDeviceInput).expect(200);

  const email = 'personal@example.test';
  await http.post('/api/auth/register').send(account(email)).expect(202);
  await http.post('/api/auth/login').send({ email, password: testPassword }).expect(403);
  await http.post('/api/auth/verify-email').send({ token: harness.tokenFor(email) }).expect(200);
  const { body } = await http.post('/api/auth/login').send({ email, password: testPassword }).expect(200);
  assert.equal(body.data.user.canAccessWorkshop, true);
  const personal = (method, path) => http[method](`/api${path}`).set('Authorization', `Bearer ${body.data.token}`);
  const dashboard = await personal('get', '/dashboard').expect(200);
  assert.equal(dashboard.body.data.metrics.customers, 0);
  assert.equal(dashboard.body.data.metrics.products, 0);
  assert.equal(dashboard.body.data.metrics.totalOrders, 0);
  assert.equal(dashboard.body.data.recentStockMovements.length, 0);

  await personal('get', `/customers/${legacy.customer.id}`).expect(404);
  await personal('get', `/repairs/${legacyOrder.id}/history`).expect(404);
  await personal('delete', `/products/${legacy.product.id}`).expect(404);
  await personal('post', '/devices').send(legacyDeviceInput).expect(422);
  await personal('post', '/products').send(legacy.productInput).expect(422);
  await personal('post', '/stock-movements').set('Idempotency-Key', movementKey())
    .send({ productId: legacy.product.id, type: 'ENTRY', quantity: 5, reason: 'Producto ajeno' }).expect(422);
  await personal('post', '/customers').send({ name: 'Inválido', phone: '555-0191', workshop: null }).expect(422);

  const own = async (path, data) => (await personal('post', path).send(data).expect(201)).body.data;
  const customer = await own('/customers', { name: 'Cliente personal', email: 'cliente@example.test' });
  const category = await own('/categories', { name: legacy.category.name });
  const device = await own('/devices', { ...legacyDeviceInput, customerId: customer.id });
  const product = await own('/products', { ...legacy.productInput, categoryId: category.id });
  const order = await own('/repairs', {
    customerId: customer.id, deviceId: device.id, categoryId: category.id,
    problemDescription: 'Orden personal',
  });
  assert.equal(order.orderNumber, 'TP-000001');
  assert.equal(customer.workshop, undefined);
  const history = await personal('get', `/repairs/${order.id}/history`).expect(200);
  assert.equal(history.body.data[0].to, 'RECEIVED');

  await personal('post', '/stock-movements').set('Idempotency-Key', movementKey())
    .send({ productId: product.id, type: 'ENTRY', quantity: 2, reason: 'Inventario personal' }).expect(201);
  const stocks = await personal('get', '/stock-movements').expect(200);
  assert.equal(stocks.body.pagination.total, 1);
  assert.equal(stocks.body.data[0].product.id, product.id);
  await authorized('get', `/customers/${customer.id}`).expect(404);
  const oldProduct = await authorized('get', `/products/${legacy.product.id}`).expect(200);
  assert.equal(oldProduct.body.data.stock, 3);
  const recents = await personal('get', '/dashboard').expect(200);
  assert.equal(recents.body.data.metrics.totalOrders, 1);
  assert.equal(recents.body.data.recentOrders[0].id, order.id);
});

test('los ejemplos se cargan una sola vez en el taller personal y conservan sus relaciones', async () => {
  async function registerPersonal(email, includeExampleData) {
    await http.post('/api/auth/register').send({ ...account(email), includeExampleData }).expect(202);
    await http.post('/api/auth/verify-email').send({ token: harness.tokenFor(email) }).expect(200);
    const { body } = await http.post('/api/auth/login').send({ email, password: testPassword }).expect(200);
    return (method, path) => http[method](`/api${path}`).set('Authorization', `Bearer ${body.data.token}`);
  }

  await http.post('/api/dashboard/examples').expect(401);
  await authorized('post', '/dashboard/examples').expect(409);
  const { body: { data: preview } } = await http.get('/api/examples').expect(200);
  assert.equal(preview.orders.length, 3);
  assert.equal(preview.products.length, 4);
  assert.ok(preview.orders.every(({ customer }) => customer.endsWith('(ejemplo)')));

  const withExamples = await registerPersonal('taller-ejemplo@example.test', true);
  const { body: { data: demo } } = await withExamples('get', '/dashboard').expect(200);
  assert.equal(demo.hasExampleData, true);
  assert.equal(demo.canLoadExampleData, false);
  assert.deepEqual(demo.metrics, {
    totalOrders: 3, pendingOrders: 1, inProgressOrders: 1, completedOrders: 1,
    customers: 3, products: 4, lowStockProducts: 2,
  });
  assert.equal(demo.recentStockMovements.length, 5);
  const active = demo.recentOrders.find((order) => order.status === 'IN_REPAIR');
  const { body: { data: history } } = await withExamples('get', `/repairs/${active.id}/history`).expect(200);
  assert.deepEqual(history.map(({ to }) => to), ['RECEIVED', 'IN_DIAGNOSIS', 'QUOTE_PENDING', 'IN_REPAIR']);
  const { body: { data: used } } = await withExamples('get', `/stock-movements?repairOrder=${active.id}`).expect(200);
  assert.equal(used[0].type, 'EXIT');
  assert.equal(used[0].newStock, used[0].previousStock - used[0].quantity);
  await withExamples('post', '/dashboard/examples').expect(200, { data: { loaded: false } });

  const personal = await registerPersonal('taller-vacio@example.test', false);
  const { body: { data: empty } } = await personal('get', '/dashboard').expect(200);
  assert.equal(empty.metrics.totalOrders, 0);
  assert.equal(empty.canLoadExampleData, true);
  await personal('get', `/repairs/${active.id}`).expect(404);
  const responses = await Promise.all([
    personal('post', '/dashboard/examples').expect(200),
    personal('post', '/dashboard/examples').expect(200),
  ]);
  assert.deepEqual(responses.map(({ body }) => body.data.loaded).sort(), [false, true]);
  const { body: { data: loaded } } = await personal('get', '/dashboard').expect(200);
  assert.equal(loaded.metrics.totalOrders, 3);
  assert.equal(loaded.hasExampleData, true);
  assert.equal((await withExamples('get', '/dashboard').expect(200)).body.data.metrics.totalOrders, 3);
});
