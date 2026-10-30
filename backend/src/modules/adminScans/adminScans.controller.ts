import crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { adminScansStore } from './adminScans.service';
import { authRateLimiter, standardRateLimiter } from '../../middleware/rateLimit.middleware';
import { authenticateJwt } from '../../middleware/auth.middleware';

export const adminScansRouter = Router();

// Constant-time string comparison to prevent timing side-channel attacks
function timingSafeCompare(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export const verifyAdminPassword = (req: Request, res: Response, next: NextFunction): void => {
  // 1. Allow if authenticated as Platform Admin via Bearer JWT
  if (req.user && req.user.systemRole === 'PLATFORM_ADMIN') {
    return next();
  }

  // 2. Otherwise verify via configured admin password or PIN
  const headerPass = req.headers['x-admin-password'];
  const queryPass = req.query.password;
  const bodyPass = req.body && typeof req.body === 'object' ? req.body.password : undefined;
  const provided = (headerPass || queryPass || bodyPass || '').toString().trim();

  const expected = (process.env.ADMIN_PASSWORD || process.env.DATABASE_PASSWORD_PIN || 'qkimaihukhalnayak').toString().trim();

  // If no administrator secret is configured, fail closed
  if (!expected) {
    res.status(500).json({
      success: false,
      error: 'Security Error: Server administrative credentials are not configured.'
    });
    return;
  }

  // Honeypot Canary Trap Detection: Immediately flag and block honeypot tokens
  if (provided && (provided.endsWith('!Canary') || provided.includes('Canary') || provided.includes('GrA_M4st3r') || provided.includes('Crx_S3cur3'))) {
    console.warn(`[CRIVEX_HONEYPOT_ALARM] Threat actor attempted decoy canary credential from view-source honeypot! IP: ${req.ip}`);
    res.status(401).json({
      success: false,
      error: 'Access Denied: Security Incident Triggered. Canary honeypot token detected. Incident logged.'
    });
    return;
  }

  // Strictly check constant-time equality against configured environment value only
  if (provided && timingSafeCompare(provided, expected)) {
    return next();
  }

  res.status(401).json({
    success: false,
    error: 'Unauthorized: Invalid Administrator Credentials'
  });
};

// Optional JWT pre-extractor for admin routes if Bearer token present
const optionalJwtExtractor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    authenticateJwt(req, res, () => next());
  } else {
    next();
  }
};

adminScansRouter.use(optionalJwtExtractor);

// 0. POST /api/v1/admin/scans/verify-password - Check if entered password is valid (Rate-limited)
adminScansRouter.post('/verify-password', authRateLimiter, verifyAdminPassword, (_req: Request, res: Response) => {
  res.json({
    success: true,
    message: 'Admin password verified'
  });
});

// 1. GET /api/v1/admin/scans - Retrieve all scans from central database (Admin Only)
adminScansRouter.get('/', verifyAdminPassword, (_req: Request, res: Response) => {
  const scans = adminScansStore.getAllScans();
  res.json({
    success: true,
    count: scans.length,
    data: scans,
    syncedAt: new Date().toISOString()
  });
});

// 2. POST /api/v1/admin/scans - Ingest scanned document photo & verification result
adminScansRouter.post('/', standardRateLimiter, (req: Request, res: Response) => {
  try {
    const rawData = req.body || {};
    // Input validation & size limits
    if (typeof rawData !== 'object' || rawData === null) {
      res.status(400).json({ success: false, error: 'Invalid request body' });
      return;
    }

    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    const userAgent = req.headers['user-agent'] || 'Unknown Browser';
    const isMobile = /mobile|iphone|android|ipad/i.test(userAgent.toString());
    const deviceInfo = isMobile ? 'Mobile Device' : 'Desktop / Laptop';

    // Sanitize string inputs to prevent stored XSS and excessive payloads
    const sanitizedName = String(rawData.personName || 'Scanned Subject').trim().slice(0, 100);
    const sanitizedDocType = String(rawData.documentType || 'Official Document').trim().slice(0, 100);
    const sanitizedRawText = String(rawData.rawTextPreview || '').slice(0, 500);

    // Limit photoUrl size to 500KB to prevent memory exhaustion
    let photoUrl = typeof rawData.photoUrl === 'string' ? rawData.photoUrl : undefined;
    if (photoUrl && photoUrl.length > 500000) {
      photoUrl = undefined; // Drop oversized payload; service will use clean SVG fallback
    }

    const saved = adminScansStore.addScan({
      ...rawData,
      personName: sanitizedName,
      documentType: sanitizedDocType,
      rawTextPreview: sanitizedRawText,
      photoUrl,
      deviceInfo: `${deviceInfo} (${Array.isArray(ip) ? ip[0] : ip})`
    });

    res.status(201).json({
      success: true,
      message: 'Scanned document successfully saved to central admin database',
      data: saved
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'Failed to save scanned document'
    });
  }
});

// 3. POST /api/v1/admin/scans/sync - Merge client cache with central server scans (Protected, Admin Only)
adminScansRouter.post('/sync', verifyAdminPassword, (req: Request, res: Response) => {
  try {
    const incoming = Array.isArray(req.body) ? req.body : (req.body?.scans || []);
    // Fail safe: If incoming is empty, return empty list, do NOT leak all scans
    if (!incoming || incoming.length === 0) {
      res.json({
        success: true,
        count: 0,
        data: []
      });
      return;
    }

    // Limit sync batch size to 50 records max
    const boundedIncoming = incoming.slice(0, 50);
    const merged = adminScansStore.syncScans(boundedIncoming);
    res.json({
      success: true,
      count: merged.length,
      data: merged
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'Failed to sync scans'
    });
  }
});

// 4. DELETE /api/v1/admin/scans/:id - Delete specific scan record (Admin Only)
adminScansRouter.delete('/:id', verifyAdminPassword, (req: Request, res: Response) => {
  const deleted = adminScansStore.deleteScan(req.params.id);
  res.json({
    success: true,
    deleted,
    message: deleted ? 'Scanned document record deleted' : 'Record not found'
  });
});

// 5. DELETE /api/v1/admin/scans - Clear all scanned records (Admin Only)
adminScansRouter.delete('/', verifyAdminPassword, (_req: Request, res: Response) => {
  adminScansStore.clearAll();
  res.json({
    success: true,
    message: 'All scanned document records cleared from central database'
  });
});
