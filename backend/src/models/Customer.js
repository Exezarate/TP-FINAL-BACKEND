import { Schema, model } from 'mongoose';

const customerSchema = new Schema({
  workshop: { type: String, default: null, select: false },
  name: { type: String, required: true },
  phone: String,
  email: String,
  address: String,
  notes: String,
  revision: { type: Number, default: 0, select: false },
}, { timestamps: true });

customerSchema.index({ workshop: 1, createdAt: -1, _id: -1 });

export const Customer = model('Customer', customerSchema);
