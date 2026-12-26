import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import {
  AuthError,
  changePassword,
  clearAuthCookie,
  completePasswordReset,
  disableTwoFactor,
  enableTwoFactor,
  getUserProfile,
  loginUser,
  regenerateRecoveryCodesForUser,
  registerUser,
  requestPasswordReset,
  setAuthCookie,
  setupTwoFactor,
  verifyTwoFactorLogin
} from '../services/auth.service.js';
import { recordAuditLog, revokeAllUserSessions } from '../services/security.service.js';
import { Session } from '../models/index.js';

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
  console.error('Auth controller error:', error?.message || 'Unexpected error');
  return res.status(500).json({
    success: false,
    message: fallback
  });
}

export const register = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const result = await registerUser(req.body || {}, req);
    setAuthCookie(res, result.token);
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
    const result = await loginUser(req.body || {}, req);
    if (!result.requiresTwoFactor && result.token) {
      setAuthCookie(res, result.token);
    }
    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to log in.');
  }
};

export const verify2FA = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const result = await verifyTwoFactorLogin(req.body || {}, req);
    setAuthCookie(res, result.token);
    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to verify two-factor code.');
  }
};

export const logout = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.authUser?.jti) {
      await Session.updateOne(
        { jti: req.authUser.jti, userEmail: req.authUser.userId },
        { $set: { revokedAt: new Date(), revokedReason: 'user_logout' } }
      );
      await recordAuditLog({
        userId: req.authUser.userId,
        eventType: 'SESSION_REVOKED',
        result: 'success',
        message: 'User signed out and terminated current session.',
        req
      });
    }
    clearAuthCookie(res);
    return res.status(200).json({ success: true, message: 'Logged out successfully.' });
  } catch (error) {
    clearAuthCookie(res);
    return handleAuthError(res, error, 'Failed to log out.');
  }
};

export const getMe = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const user = await getUserProfile(req.authUser!.id);
    return res.status(200).json({ success: true, user });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to fetch user profile.');
  }
};

export const handleSetup2FA = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const data = await setupTwoFactor(req.authUser!.id);
    return res.status(200).json({ success: true, ...data });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to start two-factor setup.');
  }
};

export const handleEnable2FA = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const data = await enableTwoFactor(req.authUser!.id, String(req.body?.code || ''), req);
    return res.status(200).json({ success: true, ...data });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to enable two-factor authentication.');
  }
};

export const handleDisable2FA = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const data = await disableTwoFactor(
      req.authUser!.id,
      String(req.body?.currentPassword || ''),
      String(req.body?.code || ''),
      req
    );
    return res.status(200).json({ success: true, ...data });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to disable two-factor authentication.');
  }
};

export const handleRegenerateRecoveryCodes = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const data = await regenerateRecoveryCodesForUser(
      req.authUser!.id,
      String(req.body?.currentPassword || ''),
      req
    );
    return res.status(200).json({ success: true, ...data });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to regenerate recovery codes.');
  }
};

export const handleChangePassword = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const data = await changePassword(
      req.authUser!.id,
      String(req.body?.currentPassword || ''),
      String(req.body?.newPassword || ''),
      req.authUser!.jti,
      req
    );
    return res.status(200).json({
      ...data,
      success: true,
      message: 'Password changed successfully. Other active sessions were signed out.'
    });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to change password.');
  }
};

export const handleForgotPassword = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const data = await requestPasswordReset(req.body?.email, req);
    return res.status(200).json({ success: true, ...data });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to process password recovery request.');
  }
};

export const handleResetPassword = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const data = await completePasswordReset(
      req.body?.token,
      String(req.body?.newPassword || ''),
      req
    );
    return res.status(200).json(data);
  } catch (error) {
    return handleAuthError(res, error, 'Failed to reset password.');
  }
};

export const handleLogoutAllDevices = async (req: AuthenticatedRequest, res: Response) => {
  if (!ensureDbConnected(res)) return;
  try {
    const count = await revokeAllUserSessions(req.authUser!.userId, { reason: 'logout_all_devices' });
    await recordAuditLog({
      userId: req.authUser!.userId,
      eventType: 'LOGOUT_ALL_DEVICES',
      result: 'success',
      message: `All ${count} active session(s) revoked by user.`,
      req
    });
    clearAuthCookie(res);
    return res.status(200).json({
      success: true,
      revokedSessions: count,
      message: 'Signed out from all devices.'
    });
  } catch (error) {
    return handleAuthError(res, error, 'Failed to log out all devices.');
  }
};
