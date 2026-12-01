import { Schema, model } from 'mongoose';

const productSchema = new Schema({
  name: { type: String, required: true },
  description: String,
  sku: { type: String, unique: true, required: true },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  purchasePrice: { type: Schema.Types.Decimal128, required: true },
  salePrice: { type: Schema.Types.Decimal128, required: true },
  stock: { type: Number, min: 0, default: 0, required: true },
  minimumStock: { type: Number, min: 0, required: true },
  revision: { type: Number, default: 0, select: false },
}, { timestamps: true });

productSchema.index({ category: 1, createdAt: -1, _id: -1 });

export const Product = model('Product', productSchema);
