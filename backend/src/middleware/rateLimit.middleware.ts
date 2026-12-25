import { Request, Response, NextFunction } from 'express';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  message?: string;
}

/**
 * Lightweight in-memory IP-based rate limiter (fixed window with automatic cleanup).
 */
export const createIpRateLimiter = ({
  windowMs,
  maxRequests,
  message = 'Too many login requests from this IP. Please try again later.'
}: RateLimiterOptions) => {
  const hits = new Map<string, RateLimitEntry>();

  // Periodic cleanup of expired windows so memory stays bounded
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(ip);
      }
    }
  }, Math.max(windowMs, 60_000));
  cleanupTimer.unref?.();

  return (req: Request, res: Response, next: NextFunction) => {
    const forwarded = req.headers['x-forwarded-for'];
    const rawIp =
      (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';

    const now = Date.now();
    let entry = hits.get(rawIp);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 1, resetAt: now + windowMs };
      hits.set(rawIp, entry);
    } else {
      entry.count += 1;
    }

    const remaining = Math.max(0, maxRequests - entry.count);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        message,
        rateLimited: true,
        retryAfterSeconds,
        remainingSeconds: retryAfterSeconds,
        lockUntil: new Date(entry.resetAt).toISOString()
      });
    }

    return next();
  };
};
