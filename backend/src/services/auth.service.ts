import crypto from 'crypto';
import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { config } from '../config/env.config.js';
import { Session, User } from '../models/index.js';
import {
  buildOtpAuthUrl,
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  getClientIp,
  hashRecoveryCode,
  parseDeviceInfo,
  sha256,
  verifyTotpCode
} from '../utils/security.util.js';
import {
  createSecurityNotification,
  recordAuditLog,
  revokeAllUserSessions
} from './security.service.js';

export class AuthError extends Error {
  statusCode: number;
  meta?: Record<string, unknown>;
  constructor(message: string, statusCode = 400, meta?: Record<string, unknown>) {
    super(message);
    this.statusCode = statusCode;
    this.meta = meta;
  }
}

export interface AuthTokenPayload {
  sub: string;
  email: string;
  name: string;
  jti: string;
  purpose?: 'session' | '2fa_challenge';
  iat: number;
  exp: number;
}

export const SESSION_COOKIE_NAME = 'mr_kanaku_session';
let warnedDevSecret = false;

const getSigningSecret = (): string => {
  const configured = (process.env.JWT_SECRET || config.jwtSecret || '').trim();
  if (configured) return configured;

  if (config.isProduction) {
    throw new AuthError('Server JWT_SECRET is not configured.', 500);
  }

  if (!warnedDevSecret) {
    warnedDevSecret = true;
    console.warn('⚠️ JWT_SECRET is not set in backend/.env. Using development signing key.');
  }
  return 'mrkanaku-dev-signing-key-configure-jwt-secret-in-env';
};

const base64UrlEncode = (input: string | Buffer): string =>
  Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const base64UrlDecode = (input: string): string => {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
};

export const setAuthCookie = (res: Response, token: string) => {
  const maxAgeMs = config.sessionTtlHours * 60 * 60 * 1000;
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    maxAge: maxAgeMs,
    path: '/'
  });
};

export const clearAuthCookie = (res: Response) => {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    path: '/'
  });
};

export const hashPassword = async (password: string): Promise<string> => bcrypt.hash(password, 10);

export const verifyPassword = async (password: string, storedHash: string): Promise<boolean> => {
  if (!storedHash) return false;
  if (storedHash.startsWith('$2')) {
    return bcrypt.compare(password, storedHash);
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedKey = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedKey.length) return false;
  return crypto.timingSafeEqual(derived, storedKey);
};

export const signJwt = (
  payload: Omit<AuthTokenPayload, 'iat' | 'exp'>,
  ttlSeconds: number
): string => {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload: AuthTokenPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + ttlSeconds
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${header}.${encodedPayload}`;
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest();
  return `${data}.${base64UrlEncode(signature)}`;
};

export const signAuthToken = (user: { id: string; email: string; name: string }, jti?: string): string => {
  const ttlSeconds = config.sessionTtlHours * 60 * 60;
  return signJwt(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      jti: jti || crypto.randomUUID(),
      purpose: 'session'
    },
    ttlSeconds
  );
};

export const verifyAuthToken = (
  token: string,
  expectedPurpose: 'session' | '2fa_challenge' = 'session'
): AuthTokenPayload => {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new AuthError('Invalid authentication token.', 401);
  }
  const [encodedHeader, encodedPayload, encodedSig] = parts;
  const data = `${encodedHeader}.${encodedPayload}`;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', getSigningSecret()).update(data).digest()
  );

  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const actualBuf = Buffer.from(encodedSig, 'utf8');
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    throw new AuthError('Invalid authentication token.', 401);
  }

  let payload: AuthTokenPayload;
  try {
    payload = JSON.parse(base64UrlDecode(encodedPayload)) as AuthTokenPayload;
  } catch {
    throw new AuthError('Malformed authentication token.', 401);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.sub || !payload.email || !payload.exp || payload.exp < nowSec) {
    throw new AuthError('Authentication session expired. Please log in again.', 401);
  }

  const actualPurpose = payload.purpose || 'session';
  if (actualPurpose !== expectedPurpose) {
    throw new AuthError('Invalid token type for this operation.', 401);
  }

  return payload;
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('mrkanaku-timing-equalization-placeholder', 10);

const LOCKOUT_DURATIONS_MINUTES: Record<number, number> = {
  3: 1,
  4: 5,
  5: 10,
  6: 20,
  7: 30
};
const MAX_LOCKOUT_MINUTES = 60;

export const formatRemainingDuration = (remainingSeconds: number): string => {
  const secs = Math.max(1, Math.ceil(remainingSeconds));
  if (secs < 60) {
    return `${secs} second${secs === 1 ? '' : 's'}`;
  }
  const mins = Math.ceil(secs / 60);
  return `${mins} minute${mins === 1 ? '' : 's'}`;
};

const buildLockoutError = (lockUntil: Date): AuthError => {
  const remainingSeconds = Math.max(1, Math.ceil((lockUntil.getTime() - Date.now()) / 1000));
  const durationText = formatRemainingDuration(remainingSeconds);
  return new AuthError(
    `Too many failed attempts. Try again in ${durationText}.`,
    423,
    {
      locked: true,
      lockUntil: lockUntil.toISOString(),
      remainingSeconds
    }
  );
};

const createSessionForUser = async (
  userDoc: { _id: any; email: string; name: string; knownDevices?: string[] },
  req?: Request,
  isNewRegistration = false
) => {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + config.sessionTtlHours * 60 * 60 * 1000);
  const device = req
    ? parseDeviceInfo(req)
    : { deviceType: 'Desktop' as const, browser: 'API Client', os: 'Unknown', deviceInfo: 'API Client', fingerprint: sha256('api') };
  const ipAddress = req ? getClientIp(req) : 'unknown';

  await Session.create({
    userId: userDoc._id,
    userEmail: userDoc.email.toLowerCase(),
    jti,
    deviceType: device.deviceType,
    browser: device.browser,
    os: device.os,
    deviceFingerprint: device.fingerprint,
    ipAddress,
    lastActiveAt: new Date(),
    expiresAt
  });

  const known = Array.isArray(userDoc.knownDevices) ? userDoc.knownDevices : [];
  const isNewDevice = !isNewRegistration && known.length > 0 && !known.includes(device.fingerprint);

  if (!known.includes(device.fingerprint)) {
    await User.updateOne(
      { _id: userDoc._id },
      { $addToSet: { knownDevices: device.fingerprint } }
    );
  }

  await recordAuditLog({
    userId: userDoc.email,
    eventType: isNewDevice ? 'NEW_DEVICE_LOGIN' : 'LOGIN_SUCCESS',
    result: 'success',
    message: isNewDevice
      ? `Successful login from a new device: ${device.deviceInfo}.`
      : `Successful login from ${device.deviceInfo}.`,
    req
  });

  if (isNewDevice) {
    await createSecurityNotification({
      userId: userDoc.email,
      severity: 'warning',
      category: 'auth',
      title: 'New Device Login Detected',
      description: `A sign-in occurred from ${device.deviceInfo}. If this wasn't you, revoke the session and change your password.`,
      eventKey: `new_device:${device.fingerprint}`
    });
  }

  const user = {
    id: String(userDoc._id),
    name: userDoc.name,
    email: userDoc.email
  };
  const token = signAuthToken(user, jti);
  return { token, user, jti };
};

export const registerUser = async (
  input: {
    fullName?: unknown;
    name?: unknown;
    email?: unknown;
    password?: unknown;
    confirmPassword?: unknown;
  },
  req?: Request
) => {
  const name = String(input.fullName || input.name || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const password = String(input.password || '');

  if (!name || name.length > 120) {
    throw new AuthError('Please enter a valid full name.', 400);
  }
  if (!email || !emailRegex.test(email) || email.length > 180) {
    throw new AuthError('Please enter a valid email address.', 400);
  }
  if (password.length < 6 || password.length > 128) {
    throw new AuthError('Password must be between 6 and 128 characters.', 400);
  }
  if (input.confirmPassword !== undefined && password !== String(input.confirmPassword)) {
    throw new AuthError('Passwords do not match.', 400);
  }

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    throw new AuthError('An account with this email already exists.', 409);
  }

  const passwordHash = await hashPassword(password);
  const device = req ? parseDeviceInfo(req) : null;
  const created = await User.create({
    name,
    email,
    passwordHash,
    knownDevices: device ? [device.fingerprint] : []
  });

  const session = await createSessionForUser(created, req, true);
  await recordAuditLog({
    userId: created.email,
    eventType: 'SESSION_CREATED',
    result: 'success',
    message: 'New user account registered and initial session created.',
    req
  });

  return { token: session.token, user: session.user };
};

export const loginUser = async (
  input: { email?: unknown; password?: unknown },
  req?: Request
) => {
  const email = String(input.email || '').trim().toLowerCase();
  const password = String(input.password || '');

  if (!email || !emailRegex.test(email)) {
    throw new AuthError('Please enter a valid email address.', 400);
  }
  if (!password) {
    throw new AuthError('Please enter your password.', 400);
  }

  const now = new Date();
  const found = await User.findOne({ email }).select('+passwordHash');

  if (!found) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    await recordAuditLog({
      userId: 'anonymous',
      eventType: 'LOGIN_FAILED',
      result: 'failure',
      message: 'Failed login attempt for unrecognized account.',
      req
    });
    throw new AuthError('Invalid email or password.', 401);
  }

  if (found.lockUntil && found.lockUntil.getTime() > now.getTime()) {
    await recordAuditLog({
      userId: found.email,
      eventType: 'LOGIN_LOCKED',
      result: 'blocked',
      message: 'Login blocked while account is temporarily locked.',
      req
    });
    throw buildLockoutError(found.lockUntil);
  }

  const valid = await verifyPassword(password, found.passwordHash);

  if (!valid) {
    const attemptTime = new Date();
    const updated = await User.findOneAndUpdate(
      {
        _id: found._id,
        $or: [{ lockUntil: null }, { lockUntil: { $lte: attemptTime } }]
      },
      [
        {
          $set: {
            failedLoginAttempts: { $add: [{ $ifNull: ['$failedLoginAttempts', 0] }, 1] }
          }
        },
        {
          $set: {
            lockoutLevel: {
              $switch: {
                branches: [
                  { case: { $lte: ['$failedLoginAttempts', 2] }, then: 0 },
                  { case: { $eq: ['$failedLoginAttempts', 3] }, then: 1 },
                  { case: { $eq: ['$failedLoginAttempts', 4] }, then: 2 },
                  { case: { $eq: ['$failedLoginAttempts', 5] }, then: 3 },
                  { case: { $eq: ['$failedLoginAttempts', 6] }, then: 4 },
                  { case: { $eq: ['$failedLoginAttempts', 7] }, then: 5 }
                ],
                default: 6
              }
            },
            lockUntil: {
              $switch: {
                branches: [
                  { case: { $lte: ['$failedLoginAttempts', 2] }, then: null },
                  { case: { $eq: ['$failedLoginAttempts', 3] }, then: new Date(attemptTime.getTime() + 1 * 60 * 1000) },
                  { case: { $eq: ['$failedLoginAttempts', 4] }, then: new Date(attemptTime.getTime() + 5 * 60 * 1000) },
                  { case: { $eq: ['$failedLoginAttempts', 5] }, then: new Date(attemptTime.getTime() + 10 * 60 * 1000) },
                  { case: { $eq: ['$failedLoginAttempts', 6] }, then: new Date(attemptTime.getTime() + 20 * 60 * 1000) },
                  { case: { $eq: ['$failedLoginAttempts', 7] }, then: new Date(attemptTime.getTime() + 30 * 60 * 1000) }
                ],
                default: new Date(attemptTime.getTime() + MAX_LOCKOUT_MINUTES * 60 * 1000)
              }
            }
          }
        }
      ],
      { new: true }
    );

    const attempts = updated?.failedLoginAttempts || 0;
    await recordAuditLog({
      userId: found.email,
      eventType: 'LOGIN_FAILED',
      result: 'failure',
      message: `Failed login attempt (count: ${attempts}).`,
      req
    });

    if (updated?.lockUntil && updated.lockUntil.getTime() > Date.now()) {
      await createSecurityNotification({
        userId: found.email,
        severity: 'warning',
        category: 'auth',
        title: 'Repeated Failed Login Attempts',
        description: `Your account was temporarily locked after ${attempts} failed login attempts.`,
        eventKey: `login_lock:${updated.lockoutLevel}`
      });
      throw buildLockoutError(updated.lockUntil);
    }

    if (!updated) {
      const latest = await User.findById(found._id).select('lockUntil').lean();
      if (latest?.lockUntil && latest.lockUntil.getTime() > Date.now()) {
        throw buildLockoutError(latest.lockUntil);
      }
    }

    throw new AuthError('Invalid email or password.', 401);
  }

  // Atomically verify unlocked before proceeding
  const resetTime = new Date();
  const unlocked = await User.findOneAndUpdate(
    {
      _id: found._id,
      $or: [{ lockUntil: null }, { lockUntil: { $lte: resetTime } }]
    },
    {
      $set: {
        failedLoginAttempts: 0,
        lockUntil: null,
        lockoutLevel: 0
      }
    },
    { new: true }
  );

  if (!unlocked) {
    const latest = await User.findById(found._id).select('lockUntil').lean();
    if (latest?.lockUntil && latest.lockUntil.getTime() > Date.now()) {
      throw buildLockoutError(latest.lockUntil);
    }
  }

  // If OPTIONAL 2FA is enabled, return a short-lived challenge token instead of a session JWT
  if (found.twoFactorEnabled) {
    const challengeToken = signJwt(
      {
        sub: String(found._id),
        email: found.email,
        name: found.name,
        jti: crypto.randomUUID(),
        purpose: '2fa_challenge'
      },
      5 * 60 // 5 minutes
    );
    return {
      requiresTwoFactor: true,
      challengeToken,
      email: found.email
    };
  }

  const session = await createSessionForUser(found, req);
  return {
    requiresTwoFactor: false,
    token: session.token,
    user: session.user
  };
};

export const verifyTwoFactorLogin = async (
  input: { challengeToken?: unknown; code?: unknown; recoveryCode?: unknown },
  req?: Request
) => {
  const challengeToken = String(input.challengeToken || '').trim();
  if (!challengeToken) {
    throw new AuthError('Two-factor challenge token is required.', 400);
  }

  const payload = verifyAuthToken(challengeToken, '2fa_challenge');
  const user = await User.findById(payload.sub).select(
    '+twoFactorSecretEncrypted +twoFactorLastUsedStep +recoveryCodeHashes'
  );

  if (!user || !user.twoFactorEnabled || !user.twoFactorSecretEncrypted) {
    throw new AuthError('Two-factor authentication is not active for this account.', 400);
  }

  const code = String(input.code || '').trim();
  const recoveryCode = String(input.recoveryCode || '').trim();

  let verified = false;
  let usedRecoveryCode = false;

  if (code) {
    const secret = decryptSecret(user.twoFactorSecretEncrypted);
    const result = verifyTotpCode(secret, code, user.twoFactorLastUsedStep ?? null);
    if (result.valid && result.step !== null) {
      user.twoFactorLastUsedStep = result.step;
      await user.save();
      verified = true;
    }
  } else if (recoveryCode) {
    const hash = hashRecoveryCode(recoveryCode);
    const idx = (user.recoveryCodeHashes || []).findIndex((h) => h === hash);
    if (idx !== -1) {
      user.recoveryCodeHashes.splice(idx, 1);
      await user.save();
      verified = true;
      usedRecoveryCode = true;
    }
  }

  if (!verified) {
    await recordAuditLog({
      userId: user.email,
      eventType: '2FA_FAILED',
      result: 'failure',
      message: 'Invalid two-factor verification code during login.',
      req
    });
    throw new AuthError('Invalid or already-used verification code.', 401);
  }

  if (usedRecoveryCode) {
    await createSecurityNotification({
      userId: user.email,
      severity: 'warning',
      category: '2fa',
      title: 'Recovery Code Used',
      description: `A single-use recovery code was used to sign in. Remaining recovery codes: ${user.recoveryCodeHashes.length}.`
    });
  }

  const session = await createSessionForUser(user, req);
  return {
    token: session.token,
    user: session.user,
    usedRecoveryCode
  };
};

// ==========================================
// Optional 2FA Management (Settings -> Security)
// ==========================================
export const setupTwoFactor = async (accountId: string) => {
  const user = await User.findById(accountId);
  if (!user) throw new AuthError('User account not found.', 404);
  if (user.twoFactorEnabled) {
    throw new AuthError('Two-factor authentication is already enabled.', 400);
  }

  const secret = generateTotpSecret();
  user.twoFactorPendingSecretEncrypted = encryptSecret(secret);
  await user.save();

  const otpauthUrl = buildOtpAuthUrl(user.email, secret);
  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, { width: 220, margin: 1 });

  return {
    qrCodeDataUrl,
    manualKey: secret
  };
};

export const enableTwoFactor = async (accountId: string, code: string, req?: Request) => {
  const user = await User.findById(accountId).select('+twoFactorPendingSecretEncrypted');
  if (!user) throw new AuthError('User account not found.', 404);
  if (!user.twoFactorPendingSecretEncrypted) {
    throw new AuthError('Please start 2FA setup before verifying.', 400);
  }

  const pendingSecret = decryptSecret(user.twoFactorPendingSecretEncrypted);
  const check = verifyTotpCode(pendingSecret, code, null);
  if (!check.valid || check.step === null) {
    await recordAuditLog({
      userId: user.email,
      eventType: '2FA_FAILED',
      result: 'failure',
      message: 'Failed to verify 6-digit code during 2FA setup.',
      req
    });
    throw new AuthError('Invalid 6-digit authentication code. Please try again.', 400);
  }

  const { plainCodes, hashedCodes } = generateRecoveryCodes(8);
  user.twoFactorEnabled = true;
  user.twoFactorSecretEncrypted = user.twoFactorPendingSecretEncrypted;
  user.twoFactorPendingSecretEncrypted = null;
  user.twoFactorLastUsedStep = check.step;
  user.recoveryCodeHashes = hashedCodes;
  await user.save();

  await recordAuditLog({
    userId: user.email,
    eventType: '2FA_ENABLED',
    result: 'success',
    message: 'Optional two-factor authentication enabled.',
    req
  });

  await createSecurityNotification({
    userId: user.email,
    severity: 'success',
    category: '2fa',
    title: 'Two-Factor Authentication Enabled',
    description: 'Your account is now protected with TOTP two-factor authentication.'
  });

  return {
    enabled: true,
    recoveryCodes: plainCodes
  };
};

export const disableTwoFactor = async (
  accountId: string,
  currentPassword: string,
  code: string,
  req?: Request
) => {
  const user = await User.findById(accountId).select(
    '+passwordHash +twoFactorSecretEncrypted +twoFactorLastUsedStep +recoveryCodeHashes'
  );
  if (!user) throw new AuthError('User account not found.', 404);
  if (!user.twoFactorEnabled) {
    throw new AuthError('Two-factor authentication is already disabled.', 400);
  }

  const passOk = await verifyPassword(currentPassword, user.passwordHash);
  if (!passOk) {
    throw new AuthError('Current password is incorrect.', 401);
  }

  let codeOk = false;
  if (user.twoFactorSecretEncrypted && code) {
    const secret = decryptSecret(user.twoFactorSecretEncrypted);
    const res = verifyTotpCode(secret, code, user.twoFactorLastUsedStep ?? null);
    if (res.valid) {
      codeOk = true;
    } else {
      const hash = hashRecoveryCode(code);
      if ((user.recoveryCodeHashes || []).includes(hash)) {
        codeOk = true;
      }
    }
  }

  if (!codeOk) {
    throw new AuthError('Please enter a valid 6-digit authenticator code or recovery code.', 401);
  }

  user.twoFactorEnabled = false;
  user.twoFactorSecretEncrypted = null;
  user.twoFactorPendingSecretEncrypted = null;
  user.twoFactorLastUsedStep = null;
  user.recoveryCodeHashes = [];
  await user.save();

  await recordAuditLog({
    userId: user.email,
    eventType: '2FA_DISABLED',
    result: 'success',
    message: 'Optional two-factor authentication disabled.',
    req
  });

  await createSecurityNotification({
    userId: user.email,
    severity: 'warning',
    category: '2fa',
    title: 'Two-Factor Authentication Disabled',
    description: '2FA was turned off for your account. Re-enable it anytime in Settings → Security.'
  });

  return { enabled: false };
};

export const regenerateRecoveryCodesForUser = async (
  accountId: string,
  currentPassword: string,
  req?: Request
) => {
  const user = await User.findById(accountId).select('+passwordHash');
  if (!user) throw new AuthError('User account not found.', 404);
  if (!user.twoFactorEnabled) {
    throw new AuthError('Enable two-factor authentication first to generate recovery codes.', 400);
  }

  const passOk = await verifyPassword(currentPassword, user.passwordHash);
  if (!passOk) {
    throw new AuthError('Current password is incorrect.', 401);
  }

  const { plainCodes, hashedCodes } = generateRecoveryCodes(8);
  user.recoveryCodeHashes = hashedCodes;
  await user.save();

  await recordAuditLog({
    userId: user.email,
    eventType: 'RECOVERY_CODES_REGENERATED',
    result: 'success',
    message: 'Two-factor recovery codes regenerated.',
    req
  });

  await createSecurityNotification({
    userId: user.email,
    severity: 'info',
    category: '2fa',
    title: 'Recovery Codes Regenerated',
    description: 'Previous recovery codes are now invalid. Save your new codes securely.'
  });

  return { recoveryCodes: plainCodes };
};

// ==========================================
// Password Change & Password Recovery
// ==========================================
export const changePassword = async (
  accountId: string,
  currentPassword: string,
  newPassword: string,
  currentJti?: string,
  req?: Request
) => {
  if (!newPassword || newPassword.length < 6 || newPassword.length > 128) {
    throw new AuthError('New password must be between 6 and 128 characters.', 400);
  }

  const user = await User.findById(accountId).select('+passwordHash');
  if (!user) throw new AuthError('User account not found.', 404);

  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) {
    await recordAuditLog({
      userId: user.email,
      eventType: 'PASSWORD_CHANGE_FAILED',
      result: 'failure',
      message: 'Password change rejected due to incorrect current password.',
      req
    });
    throw new AuthError('Current password is incorrect.', 401);
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  await user.save();

  const revokedCount = await revokeAllUserSessions(user.email, {
    exceptJti: currentJti,
    reason: 'password_changed'
  });

  await recordAuditLog({
    userId: user.email,
    eventType: 'PASSWORD_CHANGED',
    result: 'success',
    message: `Password updated successfully. ${revokedCount} other session(s) invalidated.`,
    req
  });

  await createSecurityNotification({
    userId: user.email,
    severity: 'success',
    category: '2fa',
    title: 'Password Changed Successfully',
    description: 'Your password was updated and all other active sessions were signed out.'
  });

  return { success: true, revokedOtherSessions: revokedCount };
};

export const requestPasswordReset = async (emailRaw: unknown, req?: Request) => {
  const email = String(emailRaw || '').trim().toLowerCase();
  const genericMessage =
    'If an account exists for that email, password recovery instructions have been prepared.';

  if (!email || !emailRegex.test(email)) {
    return { message: genericMessage };
  }

  const user = await User.findOne({ email });
  if (!user) {
    await recordAuditLog({
      userId: 'anonymous',
      eventType: 'PASSWORD_RESET_REQUESTED',
      result: 'success',
      message: 'Password reset requested for unrecognized email.',
      req
    });
    return { message: genericMessage };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetTokenHash = sha256(rawToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
  await user.save();

  await recordAuditLog({
    userId: user.email,
    eventType: 'PASSWORD_RESET_REQUESTED',
    result: 'success',
    message: 'Single-use expiring password reset token generated.',
    req
  });

  await createSecurityNotification({
    userId: user.email,
    severity: 'warning',
    category: 'auth',
    title: 'Password Reset Requested',
    description: 'A password recovery request was initiated for your account. If this wasn\'t you, review your security settings.'
  });

  // Never expose reset token in production API responses (requires email provider in prod)
  return config.isProduction
    ? { message: genericMessage }
    : { message: genericMessage, devResetToken: rawToken };
};

export const completePasswordReset = async (
  tokenRaw: unknown,
  newPassword: string,
  req?: Request
) => {
  const token = String(tokenRaw || '').trim();
  if (!token) {
    throw new AuthError('Password reset token is required.', 400);
  }
  if (!newPassword || newPassword.length < 6 || newPassword.length > 128) {
    throw new AuthError('New password must be between 6 and 128 characters.', 400);
  }

  const tokenHash = sha256(token);
  const now = new Date();
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: now }
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new AuthError('Password reset token is invalid or has expired.', 400);
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  user.passwordChangedAt = now;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lockoutLevel = 0;
  await user.save();

  await revokeAllUserSessions(user.email, { reason: 'password_reset' });

  await recordAuditLog({
    userId: user.email,
    eventType: 'PASSWORD_RESET_COMPLETED',
    result: 'success',
    message: 'Password recovered via single-use token. All active sessions invalidated.',
    req
  });

  await createSecurityNotification({
    userId: user.email,
    severity: 'critical',
    category: 'auth',
    title: 'Password Recovered',
    description: 'Your account password was reset and all previous sessions were signed out.',
    requiresAcknowledgement: true
  });

  return { success: true, message: 'Password reset successfully. Please log in with your new password.' };
};

export const getUserProfile = async (userId: string) => {
  const user = await User.findById(userId)
    .select('name email twoFactorEnabled notificationPreferences aiPermissions passwordChangedAt createdAt')
    .lean();
  if (!user) {
    throw new AuthError('User account not found.', 404);
  }
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    notificationPreferences: user.notificationPreferences || {
      loginAlerts: true,
      securityChanges: true,
      aiActionAlerts: true,
      sessionAlerts: true
    },
    aiPermissions: user.aiPermissions || {
      allowReadAnalysis: true,
      allowBudgetSuggestions: true,
      allowGoalAnalysis: true,
      allowReportGeneration: true
    },
    passwordChangedAt: user.passwordChangedAt || null,
    createdAt: user.createdAt
  };
};
