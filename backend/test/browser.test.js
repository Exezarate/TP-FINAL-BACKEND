import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import express from 'express';
import { chromium } from 'playwright-core';
import { initializeGeneralWorkshop } from '../src/services/exampleDataService.js';
import { startHarness, testEmail, testPassword } from '../test-support/harness.js';

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

function buildFrontend(outputDirectory, apiOrigin) {
  const directory = resolve('../frontend');
  return new Promise((resolveBuild, reject) => {
    const child = spawn(process.execPath, [
      resolve(directory, 'node_modules/vite/bin/vite.js'),
      'build', '--outDir', outputDirectory, '--emptyOutDir',
    ], {
      cwd: directory,
      env: { ...process.env, VITE_API_URL: `${apiOrigin}/api` },
      windowsHide: true,
      timeout: 60000,
    });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk) => { output = (output + chunk).slice(-2500); });
    }
    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) resolveBuild();
      else reject(new Error(`Falló la compilación de Vite. ${output}`));
    });
  });
}

function launchBrowser() {
  const options = { args: ['--no-proxy-server'] };
  const executablePath = process.env.TALLER_PRO_BROWSER;
  if (executablePath) options.executablePath = executablePath;
  else if (process.platform === 'win32') {
    const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
    if (existsSync(edge)) options.executablePath = edge;
    else options.channel = 'msedge';
  }
  return chromium.launch(options);
}

const widths = [320, 375, 768, 1024, 1440, 2000];

async function checkWidths(page, screen) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const actual = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(actual <= width, `${screen} se desborda a ${width}px (${actual}px).`);
  }
  await page.setViewportSize({ width: 1440, height: 960 });
}

test('flujo real con React, Axios, Express, SMTP y MongoDB, incluido responsive', { timeout: 150000 }, async () => {
  const outputDirectory = mkdtempSync(join(tmpdir(), 'taller-pro-browser-'));
  const staticApp = express();
  staticApp.use(express.static(outputDirectory));
  staticApp.get('/{*route}', (_req, res) => res.sendFile(join(outputDirectory, 'index.html')));
  const frontend = createServer(staticApp);
  const frontendPort = await listen(frontend);
  const frontendOrigin = `http://127.0.0.1:${frontendPort}`;

  let harness;
  let api;
  let browser;
  try {
    harness = await startHarness(frontendOrigin);
    await initializeGeneralWorkshop();
    api = createServer(harness.app);
    const apiPort = await listen(api);
    await buildFrontend(outputDirectory, `http://127.0.0.1:${apiPort}`);
    browser = await launchBrowser();
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    page.setDefaultTimeout(12000);
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    const heading = (name) => page.getByRole('heading', { name, exact: true }).first().waitFor();
    const button = (name) => page.getByRole('button', { name, exact: true });
    const link = (name) => page.getByRole('link', { name, exact: true }).first();
    const field = (label) => page.getByLabel(label, { exact: true });

    await page.goto(frontendOrigin, { waitUntil: 'domcontentloaded' });
    await heading('Panel general del taller');
    await heading('Inventario de repuestos');
    assert.equal(await page.locator('.metric').first().locator('strong').textContent(), '3');
    await checkWidths(page, 'Panel público');
    await link('Iniciar sesión').click();
    await heading('Iniciar sesión');
    await checkWidths(page, 'Inicio de sesión');
    await link('Registrate').click();
    await field('Nombre completo').fill('Técnica de prueba');
    await field('Correo electrónico').fill(testEmail);
    await field('Contraseña').fill(testPassword);
    await field('Confirmar contraseña').fill(testPassword);
    await button('Registrarme').click();
    await heading('Revisá tu correo');

    const token = harness.tokenFor(testEmail);
    assert.ok(token);
    await page.goto(`${frontendOrigin}/verificar-correo#token=${token}`);
    await button('Verificar mi correo').click();
    await heading('Correo verificado');
    await link('Iniciar sesión').click();
    await field('Correo electrónico').fill(testEmail);
    await field('Contraseña').fill(testPassword);
    await button('Ingresar').click();
    await heading('Órdenes por estado');
    assert.equal(new URL(page.url()).pathname, '/');
    await heading('Clientes');
    await heading('Dispositivos');
    await heading('Categorías');

    await link('Categorías').click();
    await link('Nueva categoría').click();
    await field('Nombre de la categoría').fill('Pantallas');
    await button('Crear registro').click();
    await heading('Pantallas');

    await link('Clientes').click();
    await link('Nuevo cliente').click();
    await field('Nombre completo').fill('Cliente de prueba');
    await field('Teléfono').fill('555-0123');
    await button('Crear registro').click();
    await heading('Cliente de prueba');
    await link('Agregar dispositivo').click();
    await field('Tipo de dispositivo').fill('Celular');
    await field('Marca').fill('Marca de prueba');
    await field('Modelo').fill('Modelo A');
    await button('Crear registro').click();
    await heading('Marca de prueba Modelo A');

    await link('Productos').click();
    await link('Nuevo producto').click();
    await field('Nombre del producto').fill('Módulo de pantalla');
    await field('SKU').fill('PAN-001');
    await field('Categoría').selectOption({ label: 'Pantallas' });
    await field('Stock mínimo').fill('1');
    await field('Precio de compra').fill('700,00');
    await field('Precio de venta').fill('1100,00');
    await button('Crear registro').click();
    await heading('Módulo de pantalla');
    await link('Registrar movimiento').click();
    await field('Cantidad').fill('2');
    await field('Motivo').fill('Inventario inicial');
    await button('Registrar movimiento').click();
    await heading('Entrada · Módulo de pantalla');

    await link('Dispositivos').click();
    await link('Marca de prueba Modelo A').click();
    await link('Nueva orden').click();
    await field('Categoría de reparación').selectOption({ label: 'Pantallas' });
    await field('Problema informado').fill('Pantalla rota');
    await field('Diagnóstico').fill('Requiere cambio de módulo');
    await field('Presupuesto estimado').fill('1200,00');
    await button('Crear orden').click();
    await heading('TP-000004');

    async function transition(label, status) {
      await button(label).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Confirmar cambio', exact: true }).click();
      await page.getByText(status, { exact: true }).first().waitFor();
    }
    await transition('Iniciar diagnóstico', 'En diagnóstico');
    await transition('Pasar a presupuesto', 'Presupuesto pendiente');
    await transition('Iniciar reparación', 'En reparación');
    await button('Registrar repuesto').click();
    await field('Producto').selectOption({ label: 'Módulo de pantalla · PAN-001' });
    await field('Cantidad').fill('1');
    await field('Motivo').fill('Reemplazo de pantalla');
    await button('Confirmar salida').click();
    await page.getByRole('link', { name: 'Módulo de pantalla', exact: true }).waitFor();

    await link('Editar orden').click();
    await field('Costo final').fill('1200,00');
    await button('Guardar cambios').click();
    await transition('Finalizar reparación', 'Reparación finalizada');
    await transition('Marcar como entregada', 'Entregado');
    await heading('Historial de estados');
    await checkWidths(page, 'Detalle de orden');

    await link('Órdenes de reparación').click();
    await field('Número de orden').fill('TP-000004');
    await link('TP-000004').waitFor();
    await checkWidths(page, 'Listado de órdenes');

    await link('Inicio').click();
    await heading('Órdenes por estado');
    assert.equal(await page.locator('.metric').first().locator('strong').textContent(), '4');
    await checkWidths(page, 'Panel del taller');

    const screenshotDirectory = process.env.TALLER_PRO_QA_DIR;
    if (screenshotDirectory) {
      mkdirSync(screenshotDirectory, { recursive: true });
      await page.screenshot({ path: resolve(screenshotDirectory, 'panel-desktop.png'), fullPage: true });
    }
    await page.setViewportSize({ width: 375, height: 820 });
    if (screenshotDirectory) {
      await page.screenshot({ path: resolve(screenshotDirectory, 'panel-movil.png'), fullPage: true });
    }
    await link('Ver todas las órdenes').click();
    await button('Abrir menú').click();
    await page.getByRole('dialog', { name: 'Menú principal' }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: 'Menú principal' }).waitFor({ state: 'hidden' });
    await button('Cerrar sesión').click();
    await heading('Iniciar sesión');

    await link('Ver sitio público').click();
    await heading('Panel general del taller');
    await heading('Inventario de repuestos');
    assert.equal(await page.locator('.metric').first().locator('strong').textContent(), '4');
    assert.equal(await page.getByText('Cliente de prueba', { exact: true }).count(), 0);
    await link('Iniciar sesión').click();
    await link('Registrate').click();

    const viewerEmail = 'usuario-navegador@example.test';
    await field('Nombre completo').fill('Usuario común');
    await field('Correo electrónico').fill(viewerEmail);
    await field('Contraseña').fill(testPassword);
    await field('Confirmar contraseña').fill(testPassword);
    await button('Registrarme').click();
    await heading('Revisá tu correo');
    const viewerToken = harness.tokenFor(viewerEmail);
    assert.ok(viewerToken);
    await page.goto(`${frontendOrigin}/verificar-correo#token=${viewerToken}`);
    await button('Verificar mi correo').click();
    await heading('Correo verificado');
    await link('Iniciar sesión').click();
    await field('Correo electrónico').fill(viewerEmail);
    await field('Contraseña').fill(testPassword);
    await button('Ingresar').click();
    await heading('Órdenes por estado');
    assert.equal(await page.locator('.metric').first().locator('strong').textContent(), '4');
    await link('Nueva orden').waitFor();
    await page.getByRole('link', { name: 'TP-000001', exact: true }).click();
    await heading('Historial de estados');
    await page.getByRole('link', { name: 'Editar orden', exact: true }).waitFor();
    await page.setViewportSize({ width: 1440, height: 960 });
    await link('Inicio').click();
    const movementDialog = page.getByRole('dialog', { name: 'Registrar movimiento' });
    const stockRow = page.getByRole('region', { name: 'Inventario de repuestos', exact: true })
      .getByRole('row', { name: /PAN-001/ });
    for (const { type, quantity, stock } of [{ type: 'ENTRY', quantity: '2', stock: '3' }, { type: 'EXIT', quantity: '1', stock: '2' }]) {
      await button('Registrar movimiento').click();
      await movementDialog.getByLabel('Producto', { exact: true }).selectOption({ label: 'Módulo de pantalla · PAN-001' });
      await movementDialog.getByLabel('Tipo de movimiento', { exact: true }).selectOption(type);
      await movementDialog.getByLabel('Cantidad', { exact: true }).fill(quantity);
      await movementDialog.getByLabel('Motivo', { exact: true }).fill('Movimiento desde la portada');
      await movementDialog.getByRole('button', { name: 'Registrar movimiento', exact: true }).click();
      await movementDialog.waitFor({ state: 'hidden' });
      await stockRow.getByRole('cell', { name: stock, exact: true }).waitFor();
      assert.equal(new URL(page.url()).pathname, '/');
    }
    assert.deepEqual(pageErrors, []);
  } finally {
    await browser?.close();
    await close(frontend);
    if (api?.listening) await close(api);
    await harness?.close();
    rmSync(outputDirectory, { recursive: true, force: true });
  }
});
