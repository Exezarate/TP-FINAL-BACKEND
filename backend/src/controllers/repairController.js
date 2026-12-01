import * as repairs from '../services/repairService.js';
import { registerMovement } from '../services/stockService.js';
import { send, sendPage } from './respond.js';

export const repairController = {
  async list(req, res) {
    sendPage(res, await repairs.listRepairs(req.filters));
  },
  async get(req, res) {
    send(res, await repairs.getRepair(req.resourceId));
  },
  async create(req, res) {
    send(res, await repairs.createRepair(req.input, req.user.id), 201);
  },
  async update(req, res) {
    send(res, await repairs.updateRepair(req.resourceId, req.input));
  },
  async status(req, res) {
    send(res, await repairs.changeRepairStatus(req.resourceId, req.input, req.user.id));
  },
  async history(req, res) {
    send(res, await repairs.getRepairHistory(req.resourceId));
  },
  async part(req, res) {
    const { record, replayed } = await registerMovement({
      ...req.input, type: 'EXIT', repairOrderId: req.resourceId,
    }, req.user.id, req.idempotencyKey);
    send(res, record, replayed ? 200 : 201);
  },
};
