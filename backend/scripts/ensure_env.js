const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const envPath = path.resolve(__dirname, '..', '.env');
const schemaPath = path.resolve(__dirname, '..', 'prisma', 'schema.prisma');

// Ensure fallback .env exists locally if missing
if (!fs.existsSync(envPath)) {
  const generatedSecret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(
    envPath,
    `PORT=10000\nNODE_ENV=production\nDATABASE_URL="file:./dev.db"\nJWT_SECRET=${generatedSecret}\nCORS_ORIGIN=*\nSTORAGE_DIR=./uploads/private\n`,
    'utf8'
  );
  console.log('[ENSURE_ENV] Created fallback .env file.');
}

// Check database provider from DATABASE_URL
const dbUrl = (process.env.DATABASE_URL || '').trim();
const isPostgres = dbUrl.startsWith('postgresql://') || dbUrl.startsWith('postgres://');
const targetProvider = isPostgres ? 'postgresql' : 'sqlite';

// Automatically adapt schema.prisma provider
if (fs.existsSync(schemaPath)) {
  let schema = fs.readFileSync(schemaPath, 'utf8');
  const providerRegex = /provider\s*=\s*["'](sqlite|postgresql)["']/;
  const currentMatch = schema.match(providerRegex);
  if (currentMatch && currentMatch[1] !== targetProvider) {
    schema = schema.replace(providerRegex, `provider = "${targetProvider}"`);
    fs.writeFileSync(schemaPath, schema, 'utf8');
    console.log(`[ENSURE_ENV] Configured Prisma schema provider to "${targetProvider}".`);
  }
}

// Fallback DATABASE_URL if completely empty
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'file:./dev.db';
  console.log('[ENSURE_ENV] Set process.env.DATABASE_URL="file:./dev.db".');
}

// Ensure prisma directory exists
const prismaDir = path.resolve(__dirname, '..', 'prisma');
if (!fs.existsSync(prismaDir)) {
  fs.mkdirSync(prismaDir, { recursive: true });
}
