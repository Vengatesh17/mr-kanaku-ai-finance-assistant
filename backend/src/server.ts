import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { config } from './config/env.config.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import authRoutes from './routes/auth.routes.js';
import apiRouter from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';

const app: Application = express();

// Trust Render's reverse proxy for accurate req.ip and HTTPS detection
app.set('trust proxy', 1);

// ==========================================
// Security & Core Middleware
// ==========================================
app.disable('x-powered-by');
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

// Enforce HTTPS redirect on production when behind reverse proxy
if (config.isProduction) {
  app.use((req, res, next) => {
    const proto = req.headers['x-forwarded-proto'];
    if (proto && proto !== 'https') {
      return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
    }
    return next();
  });
}

// Configure restricted CORS for approved frontend origins
const allowedOrigins = Array.from(
  new Set([
    ...config.allowedOrigins,
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000'
  ])
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (!config.isProduction) return callback(null, true);
      return callback(new Error('Origin not allowed by CORS policy.'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-User-Id', 'X-User-Email']
  })
);

// Cookies & Bounded Body Parsers (prevents oversized payload attacks)
app.use(cookieParser());
app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: true, limit: '256kb' }));

// ==========================================
// API Routes
// ==========================================
app.use('/api/auth', authRoutes);
app.use('/api', apiRouter);

// ==========================================
// Error Handling Middleware
// ==========================================
app.use(notFoundHandler);
app.use(errorHandler);

// ==========================================
// Server Initialization
// ==========================================
const PORT = Number(process.env.PORT) || 5000;
const HOST = '0.0.0.0';

const startServer = async () => {
  try {
    await connectDatabase();

    const server = app.listen(PORT, HOST, () => {
      console.log(`==========================================`);
      console.log(`🚀 MR Kanaku Finance Backend Server Running`);
      console.log(`📡 Host: ${HOST}`);
      console.log(`📡 Port: ${PORT}`);
      console.log(`🗄️ Database: ${mongoose.connection.name}`);
      console.log(`🌐 Environment: ${config.nodeEnv}`);
      console.log(`🩺 Health Check: http://localhost:${PORT}/api/health`);
      console.log(`🤖 AI Advisor: ${config.geminiApiKey ? '✅ Gemini API Configured' : '❌ Missing GEMINI_API_KEY'}`);
      console.log(`==========================================`);
    });

    const handleShutdown = async (signal: string) => {
      console.log(`\n${signal} signal received. Closing HTTP server and MongoDB connection...`);
      server.close(async () => {
        try {
          await disconnectDatabase();
        } catch (err) {
          console.error('Error closing MongoDB connection:', err);
        }
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  } catch (error) {
    console.error('❌ Server startup aborted:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
};

startServer();

export default app;
