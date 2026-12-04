import { Schema, model } from 'mongoose';

export const repairStatuses = [
  'RECEIVED', 'IN_DIAGNOSIS', 'QUOTE_PENDING', 'IN_REPAIR',
  'REPAIR_COMPLETED', 'DELIVERED', 'CANCELLED',
];

const statusEventSchema = new Schema({
  changedAt: { type: Date, required: true },
  from: { type: String, enum: repairStatuses, default: null },
  to: { type: String, enum: repairStatuses, required: true },
  changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  reason: String,
}, { _id: false });

const repairOrderSchema = new Schema({
  workshop: { type: String, default: null, select: false },
  orderNumber: { type: String, required: true },
  customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
  device: { type: Schema.Types.ObjectId, ref: 'Device', required: true },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  problemDescription: { type: String, required: true },
  diagnosis: String,
  status: { type: String, enum: repairStatuses, required: true },
  estimatedCost: { type: Schema.Types.Decimal128, default: null },
  finalCost: { type: Schema.Types.Decimal128, default: null },
  observations: String,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  statusHistory: { type: [statusEventSchema], select: false },
  revision: { type: Number, default: 0, select: false },
}, { timestamps: true });

repairOrderSchema.index({ workshop: 1, orderNumber: 1 }, { unique: true });
repairOrderSchema.index({ workshop: 1, createdAt: -1, _id: -1 });
repairOrderSchema.index({ workshop: 1, customer: 1, createdAt: -1, _id: -1 });
repairOrderSchema.index({ workshop: 1, device: 1, createdAt: -1, _id: -1 });
repairOrderSchema.index({ workshop: 1, status: 1, createdAt: -1, _id: -1 });
repairOrderSchema.index({ workshop: 1, category: 1 });

export const RepairOrder = model('RepairOrder', repairOrderSchema);
