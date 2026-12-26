import { Request, Response, NextFunction } from 'express';
import { config } from '../config/env.config.js';
import { Session } from '../models/index.js';
import { AuthError, SESSION_COOKIE_NAME, verifyAuthToken } from '../services/auth.service.js';
import { recordAuditLog } from '../services/security.service.js';

export interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    userId: string; // verified lowercase email
    email: string;
    name: string;
    jti: string;
    token: string;
    authSource: 'bearer' | 'cookie';
  };
}

const extractToken = (req: Request): { token: string; source: 'bearer' | 'cookie' } | null => {
  const authHeader = String(req.headers.authorization || '').trim();
  if (authHeader.startsWith('Bearer ') && authHeader.slice(7).trim().length > 0) {
    return { token: authHeader.slice(7).trim(), source: 'bearer' };
  }
  const cookieToken = (req as any).cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
    return { token: cookieToken.trim(), source: 'cookie' };
  }
  return null;
};

/**
 * Verifies signed session JWT + MongoDB Session record (revocation + inactivity timeout).
 * Always derives authenticated user identity strictly from verified session.
 */
export const requireAuthUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const extracted = extractToken(req);
  if (!extracted) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in.'
    });
  }

  // Basic CSRF origin defense for state-changing requests authenticated via cookie
  if (
    extracted.source === 'cookie' &&
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())
  ) {
    const origin = String(req.headers.origin || '').trim();
    if (origin && config.isProduction) {
      const allowed = config.allowedOrigins;
      if (allowed.length > 0 && !allowed.includes(origin)) {
        await recordAuditLog({
          userId: 'anonymous',
          eventType: 'UNAUTHORIZED_ACCESS',
          result: 'blocked',
          message: `CSRF origin check blocked ${req.method} ${req.originalUrl}.`,
          req
        });
        return res.status(403).json({
          success: false,
          message: 'Cross-site request blocked.'
        });
      }
    }
  }

  try {
    const payload = verifyAuthToken(extracted.token, 'session');

    // Enforce backend session revocation & inactivity timeout when jti is present
    if (payload.jti) {
      const session = await Session.findOne({ jti: payload.jti });
      const now = new Date();
      if (!session || session.revokedAt || session.expiresAt.getTime() <= now.getTime()) {
        return res.status(401).json({
          success: false,
          sessionExpired: true,
          message: 'Your session has been revoked or expired. Please log in again.'
        });
      }

      const inactivityLimitMs = config.sessionInactivityMinutes * 60 * 1000;
      if (now.getTime() - session.lastActiveAt.getTime() > inactivityLimitMs) {
        session.revokedAt = now;
        session.revokedReason = 'inactivity_timeout';
        await session.save();
        await recordAuditLog({
          userId: payload.email,
          eventType: 'SESSION_EXPIRED',
          result: 'blocked',
          message: 'Session terminated automatically due to inactivity timeout.',
          req
        });
        return res.status(401).json({
          success: false,
          sessionExpired: true,
          message: 'Session expired due to inactivity. Please log in again.'
        });
      }

      // Throttle lastActiveAt DB writes to once per minute
      if (now.getTime() - session.lastActiveAt.getTime() > 60_000) {
        Session.updateOne({ _id: session._id }, { $set: { lastActiveAt: now } }).catch(() => {});
      }
    }

    req.authUser = {
      id: payload.sub,
      userId: payload.email.trim().toLowerCase(),
      email: payload.email,
      name: payload.name,
      jti: payload.jti,
      token: extracted.token,
      authSource: extracted.source
    };

    return next();
  } catch (error) {
    const status = error instanceof AuthError ? error.statusCode : 401;
    const message = error instanceof Error ? error.message : 'Invalid authentication token.';
    return res.status(status).json({
      success: false,
      message
    });
  }
};
