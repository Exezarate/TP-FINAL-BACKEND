import { Schema, model } from 'mongoose';

export const movementTypes = ['ENTRY', 'EXIT', 'ADJUSTMENT'];

const stockMovementSchema = new Schema({
  workshop: { type: String, default: null, select: false },
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  type: { type: String, enum: movementTypes, required: true },
  quantity: { type: Number, min: 0, required: true },
  previousStock: { type: Number, min: 0, required: true },
  newStock: { type: Number, min: 0, required: true },
  reason: { type: String, required: true },
  repairOrder: { type: Schema.Types.ObjectId, ref: 'RepairOrder' },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  idempotencyKey: { type: String, required: true, select: false },
}, { timestamps: { createdAt: true, updatedAt: false } });

stockMovementSchema.index({ workshop: 1, user: 1, idempotencyKey: 1 }, { unique: true });
stockMovementSchema.index({ workshop: 1, createdAt: -1, _id: -1 });
stockMovementSchema.index({ workshop: 1, product: 1, createdAt: -1, _id: -1 });
stockMovementSchema.index({ workshop: 1, repairOrder: 1, createdAt: -1, _id: -1 });

export const StockMovement = model('StockMovement', stockMovementSchema);
