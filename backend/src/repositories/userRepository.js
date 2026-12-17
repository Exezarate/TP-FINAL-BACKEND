import { User } from '../models/User.js';

export function findUserById(id) {
  return User.findOne({ _id: id, systemAccount: { $ne: true } }).lean();
}

export function findUserByEmail(email) {
  return User.findOne({ email }).lean();
}

export function findUserForLogin(email) {
  return User.findOne({ email, systemAccount: { $ne: true } }).select('+password').lean();
}

export function createUser(data) {
  return User.create(data);
}

export function rotateToken(email, data) {
  return User.findOneAndUpdate({ email, isVerified: false }, {
    $set: data,
  }, { new: true }).lean();
}

export function verifyUser(tokenHash, now) {
  return User.findOneAndUpdate({
    isVerified: false,
    verificationTokenHash: tokenHash,
    verificationTokenExpires: { $gt: now },
  }, {
    $set: { isVerified: true },
    $unset: { verificationTokenHash: 1, verificationTokenExpires: 1 },
  }, { new: true }).lean();
}

export function findExampleAuthor(email) {
  return User.findOne({ email, systemAccount: true }).lean();
}

export function upsertExampleAuthor(email, password) {
  return User.findOneAndUpdate({ email, systemAccount: true }, {
    $setOnInsert: { name: 'TALLER PRO', password, isVerified: true },
  }, { upsert: true, new: true }).lean();
}

export async function claimExampleData(userId, session) {
  const result = await User.updateOne({ _id: userId, isVerified: true, exampleDataState: { $ne: 'loaded' } }, {
    $set: { exampleDataState: 'loaded' },
  }, { session });
  return result.modifiedCount === 1;
}
