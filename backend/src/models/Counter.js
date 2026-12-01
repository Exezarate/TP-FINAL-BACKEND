import { Schema, model } from 'mongoose';

const counterSchema = new Schema({
  _id: String,
  sequence: { type: Number, required: true },
}, { versionKey: false });

export const Counter = model('Counter', counterSchema);
