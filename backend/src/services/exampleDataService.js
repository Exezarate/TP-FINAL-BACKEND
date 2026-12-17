import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { createCatalog, migrateProductLabels } from '../repositories/catalogRepository.js';
import { createRepair, ensureOrderCounter, nextOrderNumber } from '../repositories/repairRepository.js';
import { createMovement } from '../repositories/stockRepository.js';
import { generalWorkshop, transaction } from '../repositories/shared.js';
import { claimExampleData, findExampleAuthor, upsertExampleAuthor } from '../repositories/userRepository.js';
import { normalizeName } from '../utils/normalize.js';

const hour = 60 * 60 * 1000;
const exampleAuthorEmail = 'muestras@taller-pro.invalid';
const cases = [
  {
    customer: 'Martina Suárez (ejemplo)',
    category: 'Celulares (ejemplo)',
    device: { type: 'Celular', brand: 'Samsung', model: 'Galaxy A32', serialNumber: 'EJ-A32-01' },
    problemDescription: 'La batería se descarga rápidamente y el teléfono se apaga al 20 %.',
    diagnosis: 'La batería está degradada. El dispositivo funciona con una batería de prueba.',
    estimatedCost: '38000.00',
    states: ['RECEIVED', 'IN_DIAGNOSIS', 'QUOTE_PENDING', 'IN_REPAIR'],
    parts: [
      { name: 'Batería Galaxy A32', sku: 'BAT-A32', purchasePrice: '16500.00', salePrice: '26500.00', minimumStock: 2, received: 7, used: 1 },
      { name: 'Módulo de pantalla A32', sku: 'PANT-A32', purchasePrice: '26000.00', salePrice: '41500.00', minimumStock: 2, received: 0 },
    ],
  },
  {
    customer: 'Julián Ortega (ejemplo)',
    category: 'Notebooks (ejemplo)',
    device: { type: 'Notebook', brand: 'Lenovo', model: 'IdeaPad 3', serialNumber: 'EJ-IP3-02' },
    problemDescription: 'La notebook tarda varios minutos en iniciar y se congela al abrir programas.',
    diagnosis: 'El disco rígido presenta errores. Se instaló un SSD y se comprobó el arranque.',
    estimatedCost: '61000.00',
    finalCost: '59500.00',
    states: ['RECEIVED', 'IN_DIAGNOSIS', 'QUOTE_PENDING', 'IN_REPAIR', 'REPAIR_COMPLETED'],
    parts: [
      { name: 'SSD SATA 480 GB', sku: 'SSD-480', purchasePrice: '28000.00', salePrice: '46500.00', minimumStock: 2, received: 2, used: 1 },
    ],
  },
  {
    customer: 'Camila Ríos (ejemplo)',
    category: 'Consolas (ejemplo)',
    device: { type: 'Consola', brand: 'Sony', model: 'PlayStation 4 Slim', serialNumber: 'EJ-PS4-03' },
    problemDescription: 'La consola enciende, pero el televisor no detecta la señal HDMI.',
    states: ['RECEIVED'],
    parts: [
      { name: 'Conector HDMI PS4 Slim', sku: 'HDMI-PS4', purchasePrice: '7500.00', salePrice: '13500.00', minimumStock: 1, received: 4 },
    ],
  },
];

async function addExampleCase(workshop, user, session, example, openedAt) {
  const customer = await createCatalog(workshop, 'customers', { name: example.customer, notes: 'Registro ficticio de demostración.' }, session);
  const category = await createCatalog(workshop, 'categories', {
    name: example.category, nameKey: normalizeName(example.category), description: 'Categoría ficticia de demostración.',
  }, session);
  const device = await createCatalog(workshop, 'devices', { ...example.device, customer: customer._id }, session);
  const statusHistory = example.states.map((to, index) => ({
    from: example.states[index - 1] ?? null, to, changedAt: new Date(openedAt + index * hour), changedBy: user,
  }));
  const orderNumber = await nextOrderNumber(workshop, session);
  const order = await createRepair(workshop, {
    orderNumber, customer: customer._id, category: category._id, device: device._id,
    problemDescription: example.problemDescription, diagnosis: example.diagnosis,
    estimatedCost: example.estimatedCost, finalCost: example.finalCost,
    status: example.states.at(-1), statusHistory, createdBy: user, createdAt: statusHistory[0].changedAt,
    observations: 'Orden ficticia de demostración.',
  }, session);

  for (const { received, used = 0, ...part } of example.parts) {
    const product = await createCatalog(workshop, 'products', {
      ...part, category: category._id, stock: received - used,
    }, session);
    if (received) {
      await createMovement(workshop, {
        product: product._id, user, type: 'ENTRY',
        quantity: received, previousStock: 0, newStock: received, createdAt: new Date(openedAt - hour),
        reason: 'Ingreso de inventario de ejemplo.', idempotencyKey: `ejemplos-${part.sku}-entrada`,
      }, session);
    }
    if (used) {
      const installedAt = statusHistory.find(({ to }) => to === 'IN_REPAIR').changedAt;
      await createMovement(workshop, {
        product: product._id, user, type: 'EXIT', repairOrder: order._id,
        quantity: used, previousStock: received, newStock: received - used, createdAt: installedAt,
        reason: 'Repuesto utilizado en la orden de ejemplo.', idempotencyKey: `ejemplos-${part.sku}-salida`,
      }, session);
    }
  }
}

async function exampleAuthor() {
  const existing = await findExampleAuthor(exampleAuthorEmail);
  if (existing) return existing;

  const password = await bcrypt.hash(randomBytes(32).toString('base64url'), 12);
  try {
    return await upsertExampleAuthor(exampleAuthorEmail, password);
  } catch (error) {
    if (error.code !== 11000) throw error;
    const winner = await findExampleAuthor(exampleAuthorEmail);
    if (!winner) throw error;
    return winner;
  }
}

export async function initializeGeneralWorkshop() {
  const author = await exampleAuthor();
  if (author.exampleDataState === 'loaded') {
    const labels = cases.flatMap(({ parts }) => parts.map(({ sku, name }) => ({
      sku, name, previousSku: `EJ-${sku}`, previousName: `${name} (ejemplo)`,
    })));
    await migrateProductLabels(generalWorkshop, labels);
    return;
  }

  await transaction(async (session) => {
    if (!await claimExampleData(author._id, session)) return;
    await ensureOrderCounter(generalWorkshop, session);
    const now = Date.now();
    for (const [index, example] of cases.entries()) {
      await addExampleCase(generalWorkshop, author._id, session, example, now - (cases.length - index) * 24 * hour);
    }
  });
}
