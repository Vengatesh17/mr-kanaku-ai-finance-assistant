import express, { Application } from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { config } from './config/env.config.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import authRoutes from './routes/auth.routes.js';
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
    allowedHeaders: ['Content-Type', 'Authorization', 'X-User-Id', 'X-User-Email']
  })
);

// Body Parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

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
    // 1. Connect to MongoDB Atlas before starting HTTP server
    await connectDatabase();

    // 2. Start Express HTTP Server only after MongoDB connects successfully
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

    // Graceful Shutdown
    const handleShutdown = async (signal: string) => {
      console.log(`\n${signal} signal received. Closing HTTP server and MongoDB connection...`);
      server.close(async () => {
        console.log('HTTP server closed.');
        try {
          await disconnectDatabase();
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
    console.error('❌ Server startup aborted:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
};

startServer();

export default app;
