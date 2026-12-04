import { Schema, model } from 'mongoose';

const deviceSchema = new Schema({
  workshop: { type: String, default: null, select: false },
  customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
  type: { type: String, required: true },
  brand: { type: String, required: true },
  model: { type: String, required: true },
  serialNumber: String,
  description: String,
  revision: { type: Number, default: 0, select: false },
}, { timestamps: true });

deviceSchema.index({ workshop: 1, customer: 1, createdAt: -1, _id: -1 });
deviceSchema.index({ workshop: 1, serialNumber: 1 }, {
  unique: true,
  partialFilterExpression: { serialNumber: { $type: 'string' } },
});

export const Device = model('Device', deviceSchema);
