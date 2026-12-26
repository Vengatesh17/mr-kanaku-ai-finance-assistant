import { Request, Response, NextFunction } from 'express';
import { config } from '../config/env.config.js';

export const notFoundHandler = (req: Request, res: Response, _next: NextFunction) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
};

export const errorHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  const status = typeof err?.status === 'number' ? err.status : 500;
  console.error('Server Error:', err?.message || 'Unknown error');

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Request payload is too large.'
    });
  }

  return res.status(status).json({
    success: false,
    message: config.isProduction ? 'An unexpected server error occurred.' : (err?.message || 'Internal Server Error')
  });
};
