import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

// In production, strictly require a strong JWT_SECRET
const rawJwtSecret = process.env.JWT_SECRET;
if (isProd) {
  if (!rawJwtSecret || rawJwtSecret.trim().length < 32 || rawJwtSecret.includes('garaa_super_secret')) {
    throw new Error(
      'FATAL SECURITY CONFIGURATION: A strong, unguessable JWT_SECRET (minimum 32 characters) must be configured in environment variables for production.'
    );
  }
}

const resolvedJwtSecret = rawJwtSecret && rawJwtSecret.trim().length >= 16
  ? rawJwtSecret.trim()
  : (isProd ? '' : 'dev_test_only_jwt_secret_not_for_production_use_minimum_32_characters');

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv,
  jwtSecret: resolvedJwtSecret,
  jwtExpiry: process.env.JWT_EXPIRY || '7d',
  storageDir: path.resolve(process.cwd(), process.env.STORAGE_DIR || './uploads/private'),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  webhookTimeoutMs: parseInt(process.env.WEBHOOK_TIMEOUT_MS || '5000', 10),
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '200', 10),
  databasePasswordPin: (process.env.DATABASE_PASSWORD_PIN || process.env.ADMIN_PASSWORD || 'qkimaihukhalnayak').trim(),
  adminPassword: (process.env.ADMIN_PASSWORD || process.env.DATABASE_PASSWORD_PIN || 'qkimaihukhalnayak').trim(),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-4-hydrogen').trim(),
  geminiFallbackModel: (process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite').trim(),
  picovoiceAccessKey: (process.env.PICOVOICE_ACCESS_KEY || '').trim(),
  criviRateLimitWindowMs: parseInt(process.env.CRIVI_RATE_LIMIT_WINDOW_MS || '300000', 10),
  criviRateLimitMax: parseInt(process.env.CRIVI_RATE_LIMIT_MAX || '30', 10),
  criviSessionTtlMs: parseInt(process.env.CRIVI_SESSION_TTL_MS || '900000', 10)
};
