import { Request, Response, NextFunction } from 'express';
import { AuthError, verifyAuthToken } from '../services/auth.service.js';

export interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    userId: string; // lowercase email (keeps compatibility with Reports & client storage keys)
    email: string;
    name: string;
    token: string;
  };
}

/**
 * Verifies the signed Bearer JWT token and attaches the authenticated user.
 */
export const requireAuthUser = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = String(req.headers.authorization || '').trim();

  if (!authHeader.startsWith('Bearer ') || authHeader.slice(7).trim().length === 0) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in.'
    });
  }

  const token = authHeader.slice(7).trim();

  try {
    const payload = verifyAuthToken(token);
    req.authUser = {
      id: payload.sub,
      userId: payload.email.trim().toLowerCase(),
      email: payload.email,
      name: payload.name,
      token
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
