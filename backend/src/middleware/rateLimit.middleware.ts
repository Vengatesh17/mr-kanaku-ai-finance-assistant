import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { RateLimit } from '../models/index.js';
import { getClientIp } from '../utils/security.util.js';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimiterOptions {
  namespace?: string;
  windowMs: number;
  maxRequests: number;
  message?: string;
  keyGenerator?: (req: Request) => string;
}

/**
 * Persistent MongoDB-backed rate limiter with automatic in-memory fallback.
 * Survives server restarts on Render and prevents brute-force floods.
 */
export const createIpRateLimiter = ({
  namespace = 'global',
  windowMs,
  maxRequests,
  message = 'Too many requests from this IP. Please try again later.',
  keyGenerator
}: RateLimiterOptions) => {
  const memoryHits = new Map<string, RateLimitEntry>();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of memoryHits.entries()) {
      if (entry.resetAt <= now) memoryHits.delete(k);
    }
  }, Math.max(windowMs, 60_000));
  cleanupTimer.unref?.();

  return async (req: Request, res: Response, next: NextFunction) => {
    const rawKey = keyGenerator ? keyGenerator(req) : getClientIp(req);
    const key = `${namespace}:${rawKey}`;
    const now = Date.now();

    let count = 1;
    let resetAtMs = now + windowMs;

    if (mongoose.connection.readyState === 1) {
      try {
        const nowDate = new Date(now);
        const existing = await RateLimit.findOne({ key }).lean();
        if (!existing || existing.resetAt.getTime() <= now) {
          const nextReset = new Date(now + windowMs);
          await RateLimit.findOneAndUpdate(
            { key },
            { $set: { count: 1, resetAt: nextReset } },
            { upsert: true, new: true }
          );
          count = 1;
          resetAtMs = nextReset.getTime();
        } else {
          const updated = await RateLimit.findOneAndUpdate(
            { key },
            { $inc: { count: 1 } },
            { new: true }
          ).lean();
          count = updated?.count || 1;
          resetAtMs = (updated?.resetAt || existing.resetAt).getTime();
        }
        // Keep nowDate referenced cleanly
        void nowDate;
      } catch {
        // Fallback to in-memory counter if MongoDB momentarily fails
        let entry = memoryHits.get(key);
        if (!entry || entry.resetAt <= now) {
          entry = { count: 1, resetAt: now + windowMs };
          memoryHits.set(key, entry);
        } else {
          entry.count += 1;
        }
        count = entry.count;
        resetAtMs = entry.resetAt;
      }
    } else {
      let entry = memoryHits.get(key);
      if (!entry || entry.resetAt <= now) {
        entry = { count: 1, resetAt: now + windowMs };
        memoryHits.set(key, entry);
      } else {
        entry.count += 1;
      }
      count = entry.count;
      resetAtMs = entry.resetAt;
    }

    const remaining = Math.max(0, maxRequests - count);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        message,
        rateLimited: true,
        retryAfterSeconds,
        remainingSeconds: retryAfterSeconds,
        lockUntil: new Date(resetAtMs).toISOString()
      });
    }

    return next();
  };
};

