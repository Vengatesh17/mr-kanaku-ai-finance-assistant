import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import { AuthError, getUserProfile, loginUser, registerUser } from '../services/auth.service.js';

function ensureDbConnected(res: Response): boolean {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'Database is not connected. Please ensure MongoDB Atlas is connected.'
    });
    return false;
  }
  return true;
}

function handleAuthError(res: Response, error: any, fallback: string) {
  if (error instanceof AuthError) {
    if (error.meta?.remainingSeconds) {
      res.setHeader('Retry-After', String(error.meta.remainingSeconds));
    }
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.meta || {})
    });
  }
  if (error?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'An account with this email already exists.'
    });
  }
  console.error('Auth controller error:', error?.message || error);
  return res.status(500).json({
    success: false,
    message: fallback
  });
}

export const register = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const result = await registerUser(req.body || {});
    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      ...result
    });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to create account.');
  }
};

export const login = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const result = await loginUser(req.body || {});
    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to log in.');
  }
};

export const getMe = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const accountId = req.authUser!.id;
    const user = await getUserProfile(accountId);
    return res.status(200).json({
      success: true,
      user
    });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to fetch user profile.');
  }
};
