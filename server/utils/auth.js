import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const accessExpiry = process.env.JWT_EXPIRE || '15m';
const refreshExpiry = process.env.JWT_REFRESH_EXPIRE || '30d';

export const signAccessToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: accessExpiry,
  });

export const signRefreshToken = (userId, tokenId) =>
  jwt.sign({ id: userId, tokenId }, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, {
    expiresIn: refreshExpiry,
  });

export const verifyAccessToken = (token) => jwt.verify(token, process.env.JWT_SECRET);

export const verifyRefreshToken = (token) =>
  jwt.verify(token, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);

export const randomToken = () => crypto.randomBytes(32).toString('hex');

export const hashToken = (value) => crypto.createHash('sha256').update(value).digest('hex');
