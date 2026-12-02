import express, { Application } from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { config } from './config/env.config.js';
import { connectDatabase } from './config/database.js';
import apiRouter from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';

const app: Application = express();

// ==========================================
// Middleware Configuration
// ==========================================

// Configure CORS for frontend access
const allowedOrigins = [
  config.frontendUrl,
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000'
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, Postman) or matching allowed list
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true); // Permissive in development
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

// Body Parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ==========================================
// API Routes
// ==========================================

app.use('/api', apiRouter);

// ==========================================
// Error Handling Middleware
// ==========================================

app.use(notFoundHandler);
app.use(errorHandler);

// ==========================================
// Server Initialization
// ==========================================

const PORT = config.port;

const startServer = async () => {
  try {
    // 1. Attempt MongoDB connection (non-fatal if offline/unreachable)
    try {
      await connectDatabase();
    } catch (err: any) {
      console.warn('⚠️ Starting without database connection:', err?.message || err);
    }

    // 2. Start Express HTTP Server
    const server = app.listen(PORT, () => {
      console.log(`==========================================`);
      console.log(`🚀 MR Kanaku Finance Backend Server Running`);
      console.log(`📡 Port: ${PORT}`);
      console.log(`🌐 Environment: ${config.nodeEnv}`);
      console.log(`🩺 Health Check: http://localhost:${PORT}/api/health`);
      console.log(`🤖 AI Advisor: ${config.geminiApiKey ? '✅ Gemini API Configured' : '❌ Missing GEMINI_API_KEY'}`);
      console.log(`==========================================`);
    });

    // Graceful Shutdown
    const handleShutdown = async (signal: string) => {
      console.log(`\n${signal} signal received. Closing HTTP server and MongoDB connection...`);
      server.close(async () => {
        console.log('HTTP server closed.');
        try {
          await mongoose.connection.close();
          console.log('MongoDB connection closed.');
        } catch (err) {
          console.error('Error closing MongoDB connection:', err);
        }
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;
