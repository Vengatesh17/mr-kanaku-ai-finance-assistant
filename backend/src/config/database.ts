import mongoose from 'mongoose';
import dns from 'dns';
import { config } from './env.config.js';

// Resolve SRV queries reliably on Windows environments
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
} catch {
  // Fallback to system default DNS
}

/**
 * Connects to MongoDB database using Mongoose
 */
export const connectDatabase = async (): Promise<boolean> => {
  const uri = process.env.MONGODB_URI || config.mongoUri;

  if (!uri) {
    console.warn('⚠️ MONGODB_URI is not defined in environment variables. Starting in standalone mode.');
    return false;
  }

  try {
    const connectionInstance = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000
    });
    console.log(`✅ MongoDB connected successfully: ${connectionInstance.connection.host}`);
    return true;
  } catch (error: any) {
    console.warn('⚠️ MongoDB connection could not be established:', error?.message || error);
    console.warn('💡 Continuing in standalone mode: AI Advisor and Health APIs remain fully operational.');
    return false;
  }
};

// Handle ongoing connection events
mongoose.connection.on('disconnected', () => {
  console.warn('⚠️ MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB connection error event:', err);
});
