const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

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

// Read DATABASE_URL from process.env or fallback to .env file
let dbUrl = (process.env.DATABASE_URL || '').trim();
if (!dbUrl && fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  const match = envContent.match(/^DATABASE_URL\s*=\s*["']?([^"'\r\n]+)["']?/m);
  if (match) {
    dbUrl = match[1].trim();
  }
}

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
  process.env.DATABASE_URL = dbUrl || 'file:./dev.db';
  console.log(`[ENSURE_ENV] Active DATABASE_URL: ${isPostgres ? '[POSTGRESQL]' : 'file:./dev.db'}`);
}

// Ensure prisma directory exists
const prismaDir = path.resolve(__dirname, '..', 'prisma');
if (!fs.existsSync(prismaDir)) {
  fs.mkdirSync(prismaDir, { recursive: true });
}
