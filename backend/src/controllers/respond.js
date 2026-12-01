import { present } from '../utils/presentation.js';

export function send(res, data, status = 200) {
  return res.status(status).json({ data: present(data) });
}

export function sendPage(res, page) {
  return res.json(present(page));
}
