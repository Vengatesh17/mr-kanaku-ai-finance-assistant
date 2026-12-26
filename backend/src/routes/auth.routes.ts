import { Router } from 'express';
import {
  getMe,
  handleChangePassword,
  handleDisable2FA,
  handleEnable2FA,
  handleForgotPassword,
  handleLogoutAllDevices,
  handleRegenerateRecoveryCodes,
  handleResetPassword,
  handleSetup2FA,
  login,
  logout,
  register,
  verify2FA
} from '../controllers/auth.controller.js';
import { requireAuthUser } from '../middleware/auth.middleware.js';
import { createIpRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

const loginRateLimiter = createIpRateLimiter({
  namespace: 'auth_login',
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many login requests from this network. Please wait and try again.'
});

const registerRateLimiter = createIpRateLimiter({
  namespace: 'auth_register',
  windowMs: 60 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many registration attempts. Please try again later.'
});

const twoFactorRateLimiter = createIpRateLimiter({
  namespace: 'auth_2fa',
  windowMs: 10 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many two-factor verification attempts. Please wait and try again.'
});

const recoveryRateLimiter = createIpRateLimiter({
  namespace: 'auth_recovery',
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many password recovery attempts. Please wait and try again.'
});

// Public auth endpoints
router.post('/register', registerRateLimiter, register);
router.post('/login', loginRateLimiter, login);
router.post('/2fa/verify-login', twoFactorRateLimiter, verify2FA);
router.post('/forgot-password', recoveryRateLimiter, handleForgotPassword);
router.post('/reset-password', recoveryRateLimiter, handleResetPassword);

// Protected session & security endpoints
router.post('/logout', requireAuthUser, logout);
router.post('/logout-all', requireAuthUser, handleLogoutAllDevices);
router.get('/me', requireAuthUser, getMe);
router.post('/change-password', requireAuthUser, twoFactorRateLimiter, handleChangePassword);

// Optional 2FA management
router.post('/2fa/setup', requireAuthUser, twoFactorRateLimiter, handleSetup2FA);
router.post('/2fa/enable', requireAuthUser, twoFactorRateLimiter, handleEnable2FA);
router.post('/2fa/disable', requireAuthUser, twoFactorRateLimiter, handleDisable2FA);
router.post('/2fa/recovery-codes/regenerate', requireAuthUser, twoFactorRateLimiter, handleRegenerateRecoveryCodes);

export default router;
