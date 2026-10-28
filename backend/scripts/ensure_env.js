const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '..', '.env');
const prismaDevDb = path.resolve(__dirname, '..', 'prisma', 'dev.db');

// Ensure .env exists with default values if not present
if (!fs.existsSync(envPath)) {
  fs.writeFileSync(
    envPath,
    'PORT=10000\nNODE_ENV=production\nDATABASE_URL="file:./dev.db"\nJWT_SECRET=crivex_jwt_secret_render_production_key_2026\nCORS_ORIGIN=*\nSTORAGE_DIR=./uploads/private\n',
    'utf8'
  );
  console.log('[ENSURE_ENV] Created fallback .env file for Render build environment.');
}

// Always ensure DATABASE_URL is defined in process.env
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'file:./dev.db';
  console.log('[ENSURE_ENV] Set process.env.DATABASE_URL="file:./dev.db".');
}

// Ensure prisma directory exists
const prismaDir = path.resolve(__dirname, '..', 'prisma');
if (!fs.existsSync(prismaDir)) {
  fs.mkdirSync(prismaDir, { recursive: true });
}
