import { Request, Response, NextFunction } from 'express';

export interface AuthenticatedRequest extends Request {
  authUser?: {
    userId: string;
    token: string;
  };
}

/**
 * Extracts and validates the authenticated user from request headers.
 * Matches the existing frontend auth session (auth_token + mr_kanaku_user_email).
 */
export const requireAuthUser = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = String(req.headers.authorization || '').trim();
  const rawUserId = String(
    req.headers['x-user-id'] || req.headers['x-user-email'] || ''
  )
    .trim()
    .toLowerCase();

  if (!authHeader.startsWith('Bearer ') || authHeader.slice(7).trim().length === 0) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Missing Bearer token.'
    });
  }

  if (!rawUserId) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Missing user identifier.'
    });
  }

  req.authUser = {
    userId: rawUserId,
    token: authHeader.slice(7).trim()
  };

  return next();
};
