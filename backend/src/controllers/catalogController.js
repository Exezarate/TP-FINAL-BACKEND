import * as catalog from '../services/catalogService.js';
import { send, sendPage } from './respond.js';

export function catalogController(resource) {
  return {
    async list(req, res) {
      sendPage(res, await catalog.listCatalog(req.workshop, resource, req.filters));
    },
    async get(req, res) {
      send(res, await catalog.getCatalog(req.workshop, resource, req.resourceId));
    },
    async create(req, res) {
      send(res, await catalog.createCatalog(req.workshop, resource, req.input), 201);
    },
    async update(req, res) {
      send(res, await catalog.updateCatalog(req.workshop, resource, req.resourceId, req.input));
    },
    async remove(req, res) {
      await catalog.removeCatalog(req.workshop, resource, req.resourceId);
      res.status(204).end();
    },
  };
}
