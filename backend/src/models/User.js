import { Schema, model } from 'mongoose';

const userSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true, select: false },
  isVerified: { type: Boolean, default: false, required: true },
  exampleDataState: { type: String, enum: ['requested', 'loaded'] },
  systemAccount: { type: Boolean, select: false },
  verificationTokenHash: { type: String, select: false },
  verificationTokenExpires: { type: Date, select: false },
}, { timestamps: true });

userSchema.index({ verificationTokenHash: 1 }, {
  unique: true,
  partialFilterExpression: { verificationTokenHash: { $type: 'string' } },
});

export const User = model('User', userSchema);
