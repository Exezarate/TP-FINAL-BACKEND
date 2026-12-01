import * as catalog from '../services/catalogService.js';
import { send, sendPage } from './respond.js';

export function catalogController(resource) {
  return {
    async list(req, res) {
      sendPage(res, await catalog.listCatalog(resource, req.filters));
    },
    async get(req, res) {
      send(res, await catalog.getCatalog(resource, req.resourceId));
    },
    async create(req, res) {
      send(res, await catalog.createCatalog(resource, req.input), 201);
    },
    async update(req, res) {
      send(res, await catalog.updateCatalog(resource, req.resourceId, req.input));
    },
    async remove(req, res) {
      await catalog.removeCatalog(resource, req.resourceId);
      res.status(204).end();
    },
  };
}
