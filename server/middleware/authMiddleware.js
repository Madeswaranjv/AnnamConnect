import User from '../models/User.js';
import { verifyAccessToken } from '../utils/auth.js';

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401);
      next(new Error('Not authorized. Bearer token is missing.'));
      return;
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.id).select('-password');

    if (!user || !user.isActive) {
      res.status(401);
      next(new Error('Not authorized. User no longer exists or is inactive.'));
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401);
    next(new Error('Not authorized. Token is invalid or expired.'));
  }
};

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    res.status(403);
    next(new Error('Forbidden. You do not have permission to access this resource.'));
    return;
  }

  next();
};

export const adminOnly = authorize('admin');
