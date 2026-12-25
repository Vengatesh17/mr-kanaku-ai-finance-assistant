import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { config } from '../config/env.config.js';
import { User } from '../models/index.js';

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
  iat: number;
  exp: number;
}

const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
let warnedDevSecret = false;

const getSigningSecret = (): string => {
  const configured = (process.env.JWT_SECRET || config.jwtSecret || '').trim();
  if (configured) return configured;

  if (config.nodeEnv === 'production') {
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

export const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, 10);
};

export const verifyPassword = async (password: string, storedHash: string): Promise<boolean> => {
  if (!storedHash) return false;
  // Standard bcrypt hash ($2a$, $2b$, $2y$)
  if (storedHash.startsWith('$2')) {
    return bcrypt.compare(password, storedHash);
  }
  // Backward compatibility for any existing scrypt salt:hash records
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const derived = crypto.scryptSync(password, salt, 64);
  const storedKey = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedKey.length) return false;

  return crypto.timingSafeEqual(derived, storedKey);
};

export const signAuthToken = (user: { id: string; email: string; name: string }): string => {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: AuthTokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    iat: nowSec,
    exp: nowSec + TOKEN_TTL_SECONDS
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const data = `${header}.${encodedPayload}`;
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest();
  return `${data}.${base64UrlEncode(signature)}`;
};

export const verifyAuthToken = (token: string): AuthTokenPayload => {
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

  return payload;
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Precomputed dummy bcrypt hash to equalize timing when email does not exist
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('mrkanaku-timing-equalization-placeholder', 10);

const LOCKOUT_DURATIONS_MINUTES: Record<number, number> = {
  3: 1,
  4: 5,
  5: 10,
  6: 20,
  7: 30
};
const MAX_LOCKOUT_MINUTES = 60;

export const getLockoutDurationMinutes = (failedAttempts: number): number => {
  if (failedAttempts < 3) return 0;
  if (failedAttempts >= 8) return MAX_LOCKOUT_MINUTES;
  return LOCKOUT_DURATIONS_MINUTES[failedAttempts] || MAX_LOCKOUT_MINUTES;
};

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

export const registerUser = async (input: {
  fullName?: unknown;
  name?: unknown;
  email?: unknown;
  password?: unknown;
  confirmPassword?: unknown;
}) => {
  const name = String(input.fullName || input.name || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const password = String(input.password || '');

  if (!name) {
    throw new AuthError('Please enter your full name.', 400);
  }
  if (!email || !emailRegex.test(email)) {
    throw new AuthError('Please enter a valid email address.', 400);
  }
  if (password.length < 6) {
    throw new AuthError('Password must be at least 6 characters.', 400);
  }
  if (input.confirmPassword !== undefined && password !== String(input.confirmPassword)) {
    throw new AuthError('Passwords do not match.', 400);
  }

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    throw new AuthError('An account with this email already exists.', 409);
  }

  const passwordHash = await hashPassword(password);
  const created = await User.create({ name, email, passwordHash });

  const user = {
    id: String(created._id),
    name: created.name,
    email: created.email
  };

  const token = signAuthToken(user);
  return { token, user };
};

export const loginUser = async (input: { email?: unknown; password?: unknown }) => {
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

  // If account does not exist, run dummy bcrypt comparison to avoid revealing email existence
  if (!found) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new AuthError('Invalid email or password.', 401);
  }

  // 1. Check whether the account is currently locked (strictly server-side timestamp)
  if (found.lockUntil && found.lockUntil.getTime() > now.getTime()) {
    throw buildLockoutError(found.lockUntil);
  }

  // 2. Verify password using bcrypt (or legacy scrypt)
  const valid = await verifyPassword(password, found.passwordHash);

  if (!valid) {
    // 3. Atomically increment failed attempts and apply progressive lockout policy
    //    Aggregation pipeline prevents race conditions under concurrent requests.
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
                default: new Date(attemptTime.getTime() + 60 * 60 * 1000)
              }
            }
          }
        }
      ],
      { new: true }
    );

    if (updated?.lockUntil && updated.lockUntil.getTime() > Date.now()) {
      throw buildLockoutError(updated.lockUntil);
    }

    // If another concurrent request locked the account right before this update
    if (!updated) {
      const latest = await User.findById(found._id).select('lockUntil').lean();
      if (latest?.lockUntil && latest.lockUntil.getTime() > Date.now()) {
        throw buildLockoutError(latest.lockUntil);
      }
    }

    throw new AuthError('Invalid email or password.', 401);
  }

  // 4. Correct password: atomically reset lockout state ONLY if not locked by a concurrent failure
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

  const user = {
    id: String(found._id),
    name: found.name,
    email: found.email
  };

  const token = signAuthToken(user);
  return { token, user };
};

export const getUserProfile = async (userId: string) => {
  const user = await User.findById(userId).lean();
  if (!user) {
    throw new AuthError('User account not found.', 404);
  }
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt
  };
};
