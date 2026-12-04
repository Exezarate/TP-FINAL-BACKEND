import * as stock from '../services/stockService.js';
import { send, sendPage } from './respond.js';

export const stockController = {
  async list(req, res) {
    sendPage(res, await stock.listMovements(req.workshop, req.filters));
  },
  async get(req, res) {
    send(res, await stock.getMovement(req.workshop, req.resourceId));
  },
  async create(req, res) {
    const { record, replayed } = await stock.registerMovement(req.workshop, req.input, req.user.id, req.idempotencyKey);
    send(res, record, replayed ? 200 : 201);
  },
};
