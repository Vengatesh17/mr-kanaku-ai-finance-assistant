import { Request, Response } from 'express';
import mongoose from 'mongoose';

export const getHealth = (_req: Request, res: Response) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.status(200).json({
    success: true,
    message: 'My Finance backend is running',
    phase: 'phase3-financial-health',
    securityRoutes: true,
    financialHealthRoutes: true,
    settingsRoutes: true,
    database: {
      connected: isConnected,
      name: isConnected ? mongoose.connection.name : null
    }
  });
};
