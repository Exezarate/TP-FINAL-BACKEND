import { User } from '../models/User.js';

export function findUserById(id) {
  return User.findById(id).lean();
}

export function findUserByEmail(email) {
  return User.findOne({ email }).lean();
}

export function findUserForLogin(email) {
  return User.findOne({ email }).select('+password').lean();
}

export function createUser(data) {
  return User.create(data);
}

export function rotateToken(email, data) {
  return User.findOneAndUpdate({ email, isVerified: false }, {
    $set: data,
  }, { new: true }).lean();
}

export function verifyUser(tokenHash, now, session) {
  return User.findOneAndUpdate({
    isVerified: false,
    verificationTokenHash: tokenHash,
    verificationTokenExpires: { $gt: now },
  }, {
    $set: { isVerified: true },
    $unset: { verificationTokenHash: 1, verificationTokenExpires: 1 },
  }, { new: true, session }).lean();
}

export async function claimExampleData(userId, session) {
  const result = await User.updateOne({ _id: userId, isVerified: true, exampleDataState: { $ne: 'loaded' } }, {
    $set: { exampleDataState: 'loaded' },
  }, { session });
  return result.modifiedCount === 1;
}
