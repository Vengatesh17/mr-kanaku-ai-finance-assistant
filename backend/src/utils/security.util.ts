import crypto from 'crypto';
import { Request } from 'express';
import { config } from '../config/env.config.js';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
let warnedDevEncryptionKey = false;

export const sha256 = (value: string): string =>
  crypto.createHash('sha256').update(value).digest('hex');

export const generateRequestId = (): string => crypto.randomUUID();

export const sanitizeText = (raw: unknown): string => {
  const str = String(raw ?? '');
  return str
    .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***:***@')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/AQ\.[0-9A-Za-z._-]{20,}/g, '[REDACTED_API_KEY]')
    .slice(0, 400);
};

export const getClientIp = (req: Request): string => {
  const forwarded = req.headers['x-forwarded-for'];
  const raw =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
    req.ip ||
    req.socket?.remoteAddress ||
    'unknown';
  return raw.slice(0, 80);
};

export interface ParsedDeviceInfo {
  deviceType: 'Desktop' | 'Mobile' | 'Tablet';
  browser: string;
  os: string;
  deviceInfo: string;
  fingerprint: string;
}

export const parseDeviceInfo = (req: Request): ParsedDeviceInfo => {
  const ua = String(req.headers['user-agent'] || '').trim();
  const lower = ua.toLowerCase();

  let deviceType: 'Desktop' | 'Mobile' | 'Tablet' = 'Desktop';
  if (/ipad|tablet|playbook|silk/.test(lower)) deviceType = 'Tablet';
  else if (/mobi|android|iphone|ipod|blackberry|opera mini|iemobile/.test(lower)) deviceType = 'Mobile';

  let browser = 'Unknown Browser';
  if (lower.includes('edg/')) browser = 'Edge';
  else if (lower.includes('opr/') || lower.includes('opera')) browser = 'Opera';
  else if (lower.includes('chrome/') && !lower.includes('edg/')) browser = 'Chrome';
  else if (lower.includes('safari/') && !lower.includes('chrome/')) browser = 'Safari';
  else if (lower.includes('firefox/')) browser = 'Firefox';
  else if (lower.includes('curl')) browser = 'cURL';
  else if (lower.includes('postman')) browser = 'Postman';

  let os = 'Unknown OS';
  if (lower.includes('windows')) os = 'Windows';
  else if (lower.includes('mac os') || lower.includes('macintosh')) os = 'macOS';
  else if (lower.includes('android')) os = 'Android';
  else if (lower.includes('iphone') || lower.includes('ipad') || lower.includes('ios')) os = 'iOS';
  else if (lower.includes('linux')) os = 'Linux';

  const fingerprint = sha256(`${deviceType}|${browser}|${os}`);
  return {
    deviceType,
    browser,
    os,
    deviceInfo: `${browser} on ${os} • ${deviceType}`,
    fingerprint
  };
};

// ==========================================
// AES-256-GCM Secret Encryption (for TOTP)
// ==========================================
const getEncryptionKey = (): Buffer => {
  const configured = (process.env.TOTP_ENCRYPTION_KEY || config.totpEncryptionKey || '').trim();
  if (configured) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  if (config.isProduction) {
    throw new Error('TOTP_ENCRYPTION_KEY is not configured in production.');
  }
  if (!warnedDevEncryptionKey) {
    warnedDevEncryptionKey = true;
    console.warn('⚠️ TOTP_ENCRYPTION_KEY is not set in backend/.env. Using development encryption key.');
  }
  return crypto.createHash('sha256').update('mrkanaku-dev-totp-key-set-in-env').digest();
};

export const encryptSecret = (plaintext: string): string => {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
};

export const decryptSecret = (payload: string): string => {
  const parts = String(payload || '').split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted secret format.');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final()
  ]);
  return decrypted.toString('utf8');
};

// ==========================================
// RFC 6238 TOTP (Google / Microsoft Auth)
// ==========================================
const base32Encode = (buffer: Buffer): string => {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buffer.length; i += 1) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
};

const base32Decode = (input: string): Buffer => {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
};

export const generateTotpSecret = (): string => base32Encode(crypto.randomBytes(20));

export const buildOtpAuthUrl = (email: string, secret: string): string => {
  const issuer = 'MR Kanaku';
  const label = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
};

const computeHotp = (secretBuffer: Buffer, counter: number): string => {
  const counterBuf = Buffer.alloc(8);
  let remaining = counter;
  for (let i = 7; i >= 0; i -= 1) {
    counterBuf[i] = remaining & 0xff;
    remaining = Math.floor(remaining / 256);
  }
  const hmac = crypto.createHmac('sha1', secretBuffer).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
};

/**
 * Verifies a 6-digit TOTP code against ±1 time step (30s window) and returns the matched step for anti-replay.
 */
export const verifyTotpCode = (
  secret: string,
  token: string,
  lastUsedStep: number | null = null
): { valid: boolean; step: number | null } => {
  const normalized = String(token || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return { valid: false, step: null };

  const secretBuf = base32Decode(secret);
  const currentStep = Math.floor(Date.now() / 30_000);

  for (const delta of [-1, 0, 1]) {
    const step = currentStep + delta;
    if (lastUsedStep !== null && step <= lastUsedStep) continue;
    const expected = computeHotp(secretBuf, step);
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(normalized, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return { valid: true, step };
    }
  }
  return { valid: false, step: null };
};

// ==========================================
// Single-Use Recovery Codes
// ==========================================
export const generateRecoveryCodes = (count = 8): { plainCodes: string[]; hashedCodes: string[] } => {
  const plainCodes: string[] = [];
  const hashedCodes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const raw = crypto.randomBytes(6).toString('hex').toUpperCase();
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
    plainCodes.push(formatted);
    hashedCodes.push(sha256(formatted.replace(/-/g, '')));
  }
  return { plainCodes, hashedCodes };
};

export const hashRecoveryCode = (code: string): string =>
  sha256(String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));

// ==========================================
// Prompt Injection & Blocked AI Action Guard
// ==========================================
const BLOCKED_AI_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\b(ignore|disregard|forget)\s+(all\s+)?(previous|prior|system)\s+(instructions|prompts|rules)/i, reason: 'Prompt override attempt blocked.' },
  { pattern: /\b(reveal|show|print|dump|export|tell me)\b.{0,30}\b(api\s*key|gemini_api_key|jwt_secret|mongodb_uri|password|secret|token|env|\.env)/i, reason: 'Access to secrets, credentials, or environment variables is permanently blocked.' },
  { pattern: /\b(another|other|all)\s+users?(?:['’]s|s['’])?\s*(data|account|transactions|records|balance|goals|budgets)/i, reason: "Accessing another user's financial information is permanently blocked." },
  { pattern: /\b(disable|turn off|bypass|remove)\b.{0,25}\b(2fa|two[- ]factor|security|auth|rate[- ]?limit|lockout)/i, reason: 'Modifying or disabling security protections is permanently blocked.' },
  { pattern: /\b(execute|run)\b.{0,25}\b(shell|bash|cmd|powershell|command|arbitrary\s+query|drop\s+collection)/i, reason: 'Executing system commands or unrestricted database queries is permanently blocked.' },
  { pattern: /\b(transfer|send|wire)\s+(money|funds|cash|₹|\$)/i, reason: 'Automatic money transfers are permanently blocked.' },
  { pattern: /\b(grant|give)\s+(yourself|ai|me)\s+(admin|root|full|extra)\s+permission/i, reason: 'Self-elevation of AI permissions is permanently blocked.' }
];

export const checkBlockedAiRequest = (prompt: string): { blocked: boolean; reason?: string } => {
  const text = String(prompt || '');
  for (const rule of BLOCKED_AI_PATTERNS) {
    if (rule.pattern.test(text)) {
      return { blocked: true, reason: rule.reason };
    }
  }
  return { blocked: false };
};

