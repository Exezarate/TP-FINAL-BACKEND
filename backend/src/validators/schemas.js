import { repairStatuses } from '../models/RepairOrder.js';
import { movementTypes } from '../models/StockMovement.js';
import { code, date, email, id, integer, money, oneOf, optionalText, password, text } from './fields.js';

const pageFields = {
  page: integer({ min: 1, max: 100000, query: true, fallback: 1 }),
  limit: integer({ min: 1, max: 100, query: true, fallback: 20 }),
};
const searchFields = { ...pageFields, q: optionalText(120) };
const dateFields = { from: date, to: date };
const description = optionalText(3000);
const editableRepair = {
  categoryId: id(),
  problemDescription: text({ max: 3000 }),
  diagnosis: description,
  estimatedCost: money({ required: false }),
  observations: description,
};

export const queryFields = {
  customers: searchFields,
  devices: { ...searchFields, customer: id({ required: false }) },
  categories: searchFields,
  products: {
    ...searchFields,
    category: id({ required: false }),
    stock: oneOf(['low', 'out', 'ok'], { required: false }),
  },
  repairs: {
    ...pageFields,
    ...dateFields,
    orderNumber: code(false),
    status: oneOf(repairStatuses, { required: false }),
    customer: id({ required: false }),
    device: id({ required: false }),
  },
  stock: {
    ...pageFields,
    ...dateFields,
    product: id({ required: false }),
    repairOrder: id({ required: false }),
    type: oneOf(movementTypes, { required: false }),
  },
};

export const bodyFields = {
  register: {
    name: text(), email: email(), password: password({ registration: true }), confirmPassword: password({ registration: true }),
    includeExampleData: oneOf([true, false], { required: false }),
  },
  login: { email: email(), password: password() },
  verifyEmail: { token: text({ max: 128 }) },
  resendVerification: { email: email() },
  customer: { name: text(), phone: optionalText(50), email: email({ required: false }), address: optionalText(500), notes: description },
  device: { customerId: id(), type: text({ max: 100 }), brand: text(), model: text(), serialNumber: code(false), description },
  category: { name: text(), description },
  product: {
    name: text(), description, sku: code(), categoryId: id(),
    purchasePrice: money(), salePrice: money(), minimumStock: integer(),
  },
  createRepair: { customerId: id(), deviceId: id(), ...editableRepair },
  updateRepair: { ...editableRepair, finalCost: money({ required: false }) },
  repairStatus: { expectedStatus: oneOf(repairStatuses), status: oneOf(repairStatuses), reason: description },
  part: { productId: id(), quantity: integer({ min: 1 }), reason: text({ max: 1500 }) },
  movement: {
    productId: id(), type: oneOf(movementTypes), quantity: integer(), reason: text({ max: 1500 }),
  },
};
