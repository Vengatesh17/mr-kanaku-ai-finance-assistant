import mongoose from 'mongoose';
import dns from 'dns';
import { config } from './env.config.js';

// Resolve SRV queries reliably on Windows environments
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
} catch {
  // Fallback to system default DNS
}

let connectionPromise: Promise<typeof mongoose> | null = null;
let listenersRegistered = false;

/**
 * Redacts credentials if a MongoDB connection URI ever appears in an error message.
 */
const sanitizeErrorMessage = (error: unknown): string => {
  const raw = error instanceof Error ? error.message : String(error || 'Unknown database error');
  return raw.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***:***@');
};

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log(
      `✅ MongoDB connected: host=${mongoose.connection.host}, db=${mongoose.connection.name}`
    );
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️ MongoDB disconnected');
  });

  mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB connection error event:', sanitizeErrorMessage(err));
  });
};

/**
 * Connects to MongoDB Atlas using Mongoose.
 * Reuses an active or in-flight connection to avoid duplicate connections,
 * and throws on failure so the server only starts when connected.
 */
export const connectDatabase = async (): Promise<typeof mongoose> => {
  registerConnectionListeners();

  // Reuse existing active connection
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  // Reuse in-flight connection attempt
  if (connectionPromise) {
    return connectionPromise;
  }

  const uri = (process.env.MONGODB_URI || config.mongoUri || '').trim();
  if (!uri) {
    throw new Error('MONGODB_URI is not defined. Please set it in backend/.env.');
  }

  connectionPromise = mongoose
    .connect(uri, {
      dbName: config.mongoDbName,
      serverSelectionTimeoutMS: 10000
    })
    .catch((error) => {
      connectionPromise = null;
      const safeMessage = sanitizeErrorMessage(error);
      console.error('❌ Failed to connect to MongoDB Atlas:', safeMessage);
      throw new Error(`MongoDB connection failed: ${safeMessage}`);
    });

  return connectionPromise;
};

/**
 * Gracefully closes the active MongoDB connection if open.
 */
export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
  connectionPromise = null;
};
