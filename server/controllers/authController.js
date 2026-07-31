import crypto from 'crypto';
import User from '../models/User.js';
import { hashToken, randomToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/auth.js';

const allowedRoles = ['donor', 'recipient', 'volunteer', 'admin'];

const normalizeRole = (role) => {
  if (!role) {
    return role;
  }

  return role === 'receiver' ? 'recipient' : role;
};

const buildAuthPayload = async (user, res, statusCode, message) => {
  const tokenId = crypto.randomUUID();
  const accessToken = signAccessToken(user._id);
  const refreshToken = signRefreshToken(user._id, tokenId);

  user.refreshTokens.push({
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });

  await user.save();

  res.status(statusCode).json({
    success: true,
    message,
    token: accessToken,
    refreshToken,
    user: user.toJSON(),
  });
};

export const registerUser = async (req, res, next) => {
  try {
    const { name, email, password, phone, role, address, language } = req.body;

    if (!name || !email || !password || !phone) {
      res.status(400);
      throw new Error('name, email, password, and phone are required');
    }

    const normalizedEmail = email.toLowerCase().trim();
    const normalizedRole = normalizeRole(role);

    if (normalizedRole && !allowedRoles.includes(normalizedRole)) {
      res.status(400);
      throw new Error('Invalid role value');
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      res.status(409);
      throw new Error('User already exists with this email');
    }

    const verificationToken = randomToken();

    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      phone,
      role: normalizedRole || 'recipient',
      address: address || '',
      language: language || 'en',
      emailVerificationToken: hashToken(verificationToken),
      emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    await buildAuthPayload(user, res, 201, 'Registration successful');
  } catch (error) {
    next(error);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400);
      throw new Error('Email and password are required');
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !(await user.matchPassword(password))) {
      res.status(401);
      throw new Error('Invalid email or password');
    }

    if (!user.isActive) {
      res.status(403);
      throw new Error('Your account is inactive');
    }

    await buildAuthPayload(user, res, 200, 'Login successful');
  } catch (error) {
    next(error);
  }
};

export const refreshSession = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      res.status(400);
      throw new Error('refreshToken is required');
    }

    const decoded = verifyRefreshToken(refreshToken);
    const user = await User.findById(decoded.id);

    if (!user) {
      res.status(401);
      throw new Error('User not found for refresh token');
    }

    const tokenHash = hashToken(refreshToken);
    const tokenRecord = user.refreshTokens.find(
      (item) => item.tokenHash === tokenHash && item.expiresAt > new Date(),
    );

    if (!tokenRecord) {
      res.status(401);
      throw new Error('Refresh token is invalid or expired');
    }

    res.status(200).json({
      success: true,
      token: signAccessToken(user._id),
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
};

export const logoutUser = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken && req.user) {
      req.user.refreshTokens = req.user.refreshTokens.filter(
        (item) => item.tokenHash !== hashToken(refreshToken),
      );
      await req.user.save();
    }

    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const getCurrentUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select('-password')
      .populate('ratings.ratedBy', 'name avatarUrl');

    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    const { name, email, phone, address, role, password, language, savedLocation, savedRadiusKm, avatarUrl } =
      req.body;

    if (name !== undefined) user.name = name;
    if (email !== undefined) user.email = email.toLowerCase().trim();
    if (phone !== undefined) user.phone = phone;
    if (address !== undefined) user.address = address;
    if (language !== undefined) user.language = language;
    if (avatarUrl !== undefined) user.avatarUrl = avatarUrl;

    if (role !== undefined) {
      const normalizedRole = normalizeRole(role);
      if (!allowedRoles.includes(normalizedRole)) {
        res.status(400);
        throw new Error('Invalid role value');
      }
      user.role = normalizedRole;
    }

    if (password !== undefined && password.trim()) {
      user.password = password;
    }

    if (savedLocation?.coordinates?.length === 2) {
      user.savedLocation = {
        address: savedLocation.address || '',
        type: 'Point',
        coordinates: savedLocation.coordinates,
      };
    }

    if (savedRadiusKm !== undefined) {
      user.savedRadiusKm = savedRadiusKm;
    }

    const updatedUser = await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: updatedUser,
    });
  } catch (error) {
    next(error);
  }
};

export const saveSearch = async (req, res, next) => {
  try {
    const { name, filters } = req.body;

    if (!name) {
      res.status(400);
      throw new Error('Saved search name is required');
    }

    const user = await User.findById(req.user._id);
    user.savedSearches.push({
      name,
      filters: filters || {},
    });
    await user.save();

    res.status(201).json({
      success: true,
      message: 'Search saved successfully',
      data: user.savedSearches,
    });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase().trim() });

    if (!user) {
      res.status(200).json({
        success: true,
        message: 'If this email exists, a reset link has been prepared.',
      });
      return;
    }

    const resetToken = randomToken();
    user.passwordResetToken = hashToken(resetToken);
    user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset link generated',
      resetToken,
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const tokenHash = hashToken(req.params.token);
    const user = await User.findOne({
      passwordResetToken: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      res.status(400);
      throw new Error('Password reset token is invalid or expired');
    }

    user.password = req.body.password;
    user.passwordResetToken = '';
    user.passwordResetExpiresAt = null;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successful',
    });
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (req, res, next) => {
  try {
    const tokenHash = hashToken(req.params.token);
    const user = await User.findOne({
      emailVerificationToken: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      res.status(400);
      throw new Error('Verification token is invalid or expired');
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = '';
    user.emailVerificationExpiresAt = null;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Email verified successfully',
    });
  } catch (error) {
    next(error);
  }
};
