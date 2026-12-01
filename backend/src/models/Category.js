import { Schema, model } from 'mongoose';

const categorySchema = new Schema({
  name: { type: String, required: true },
  nameKey: { type: String, required: true, unique: true, select: false },
  description: String,
  revision: { type: Number, default: 0, select: false },
}, { timestamps: true });

export const Category = model('Category', categorySchema);
