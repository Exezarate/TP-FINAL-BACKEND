import { Schema, model } from 'mongoose';

const categorySchema = new Schema({
  workshop: { type: String, default: null, select: false },
  name: { type: String, required: true },
  nameKey: { type: String, required: true, select: false },
  description: String,
  revision: { type: Number, default: 0, select: false },
}, { timestamps: true });

categorySchema.index({ workshop: 1, nameKey: 1 }, { unique: true });

export const Category = model('Category', categorySchema);
