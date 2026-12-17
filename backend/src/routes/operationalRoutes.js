import { Router } from 'express';
import { catalogController } from '../controllers/catalogController.js';
import { repairController } from '../controllers/repairController.js';
import { send } from '../controllers/respond.js';
import { stockController } from '../controllers/stockController.js';
import { requireIdempotency, validateBody, validateId, validateQuery } from '../middlewares/validate.js';
import { transaction } from '../repositories/shared.js';
import { getDashboard } from '../services/dashboardService.js';
import { loadWorkshopExamples } from '../services/exampleDataService.js';
import { bodyFields, queryFields } from '../validators/schemas.js';

function catalogRoutes(resource, fields) {
  const router = Router();
  const controller = catalogController(resource);
  router.get('/', validateQuery(queryFields[resource]), controller.list);
  router.get('/:id', validateId, controller.get);
  router.post('/', validateBody(fields), controller.create);
  router.put('/:id', validateId, validateBody(fields), controller.update);
  router.delete('/:id', validateId, controller.remove);
  return router;
}

export function operationalRoutes() {
  const router = Router();
  router.use('/customers', catalogRoutes('customers', bodyFields.customer));
  router.use('/devices', catalogRoutes('devices', bodyFields.device));
  router.use('/categories', catalogRoutes('categories', bodyFields.category));
  router.use('/products', catalogRoutes('products', bodyFields.product));

  router.get('/repairs', validateQuery(queryFields.repairs), repairController.list);
  router.post('/repairs', validateBody(bodyFields.createRepair), repairController.create);
  router.get('/repairs/:id', validateId, repairController.get);
  router.put('/repairs/:id', validateId, validateBody(bodyFields.updateRepair), repairController.update);
  router.patch('/repairs/:id/status', validateId, validateBody(bodyFields.repairStatus), repairController.status);
  router.get('/repairs/:id/history', validateId, repairController.history);
  router.post('/repairs/:id/parts', validateId, requireIdempotency, validateBody(bodyFields.part), repairController.part);

  router.get('/stock-movements', validateQuery(queryFields.stock), stockController.list);
  router.get('/stock-movements/:id', validateId, stockController.get);
  router.post('/stock-movements', requireIdempotency, validateBody(bodyFields.movement), stockController.create);

  router.get('/dashboard', async (req, res) => {
    const dashboard = await getDashboard(req.workshop);
    send(res, {
      ...dashboard,
      hasExampleData: req.user.hasExampleData,
      canLoadExampleData: req.workshop !== null && !req.user.hasExampleData,
    });
  });
  router.post('/dashboard/examples', async (req, res) => {
    const loaded = await transaction((session) => loadWorkshopExamples(req.workshop, session));
    send(res, { loaded });
  });
  return router;
}
