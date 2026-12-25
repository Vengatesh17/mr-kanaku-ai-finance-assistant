import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Load root and backend environment files. Existing process values and values loaded
// from the root file take precedence; the backend file can supply missing settings.
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env'),
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env')
];

for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
}

// Fallback in case none existed
if (!process.env.MONGODB_URI && !process.env.GEMINI_API_KEY) {
  dotenv.config();
}

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  mongoUri: (process.env.MONGODB_URI || '').trim(),
  mongoDbName: (process.env.MONGODB_DB_NAME || 'mrkanaku').trim(),
  jwtSecret: (process.env.JWT_SECRET || '').trim(),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  twelveDataApiKey: process.env.TWELVE_DATA_API_KEY || ''
};
