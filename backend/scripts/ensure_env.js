const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const envPath = path.resolve(__dirname, '..', '.env');

// Ensure .env exists with default values if not present
if (!fs.existsSync(envPath)) {
  const generatedSecret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(
    envPath,
    `PORT=10000\nNODE_ENV=production\nDATABASE_URL="file:./dev.db"\nJWT_SECRET=${generatedSecret}\nCORS_ORIGIN=*\nSTORAGE_DIR=./uploads/private\n`,
    'utf8'
  );
  console.log('[ENSURE_ENV] Created secure fallback .env file with generated random entropy key.');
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
