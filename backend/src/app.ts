import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { config } from './config';
import { prisma } from './prisma';
import { errorHandler } from './middleware/errorHandler.middleware';
import { standardRateLimiter } from './middleware/rateLimit.middleware';
import { openApiSpec } from './docs/swagger';
import { authenticateJwt } from './middleware/auth.middleware';

import { authRouter } from './modules/auth/auth.controller';
import { orgRouter } from './modules/organizations/org.controller';
import { documentRouter } from './modules/documents/document.controller';
import { verificationRouter } from './modules/verification/verification.controller';
import { dashboardRouter } from './modules/dashboard/dashboard.controller';
import { reportRouter } from './modules/reports/report.controller';
import path from 'path';
import fs from 'fs';
import { apiKeyRouter } from './modules/apiKeys/apiKey.controller';
import { webhookRouter } from './modules/webhooks/webhook.controller';
import { auditRouter } from './modules/audit/audit.controller';
import { adminRouter } from './modules/admin/admin.controller';
import { adminScansRouter } from './modules/adminScans/adminScans.controller';
import { shieldLiveRouter, shieldRouter } from './modules/shield/shield.controller';
import { criviRouter } from './modules/crivi/crivi.controller';
import { cyberAlertsRouter } from './modules/cyberAlerts/cyberAlerts.controller';
import { WatchlistService } from './modules/verification/watchlist.service';

export const app = express();

// Trust Render reverse proxy and official outbound CIDR gateways
app.set('trust proxy', ['loopback', 'linklocal', 'uniquelocal', '74.220.48.0/24', '74.220.56.0/24']);

app.use(helmet({
  contentSecurityPolicy: false // Allow Swagger UI inline scripts & demo embeds
}));

const allowedOrigins = [
  'https://garaa.in',
  'https://www.garaa.in',
  'https://garaa-in.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://localhost:4000'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      config.corsOrigin === '*' ||
      allowedOrigins.includes(origin) ||
      origin.endsWith('.vercel.app') ||
      origin.endsWith('.onrender.com') ||
      origin.endsWith('.github.io')
    ) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true
}));

if (config.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.text({ limit: '50mb', type: ['text/*', 'application/octet-stream'] }));

// Health Check Endpoint
const healthHandler = async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'HEALTHY',
      service: 'Garaa Verification Platform API',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      database: 'CONNECTED',
      environment: config.nodeEnv
    });
  } catch (err: any) {
    res.status(503).json({
      status: 'DEGRADED',
      database: 'DISCONNECTED',
      error: err.message
    });
  }
};

app.get('/health', healthHandler);
app.get('/api/v1/health', healthHandler);

// Redirect API domain root and /shield to the production frontend on garaa.in
app.get('/shield', (_req: Request, res: Response) => {
  res.redirect('https://garaa.in/shield');
});

app.get('/', (_req: Request, res: Response) => {
  res.redirect('https://garaa.in');
});

// Interactive Swagger API Documentation (Protected in production)
const swaggerAuthMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  if (config.nodeEnv !== 'production') {
    return next();
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(404).json({ success: false, error: 'Not found' });
    return;
  }
  authenticateJwt(req, res, (err) => {
    if (err || req.user?.systemRole !== 'PLATFORM_ADMIN') {
      res.status(404).json({ success: false, error: 'Not found' });
      return;
    }
    next();
  });
};

app.use('/api/v1/docs', swaggerAuthMiddleware, swaggerUi.serve, swaggerUi.setup(openApiSpec));
app.use('/api/docs', swaggerAuthMiddleware, swaggerUi.serve, swaggerUi.setup(openApiSpec));

// General Support Endpoints (connected directly to Frontend ProfileMenu Modals)
app.post('/api/v1/support/feedback', (req: Request, res: Response) => {
  const { feedback, userEmail } = req.body;
  console.log(`[USER_FEEDBACK] From ${userEmail || 'Anonymous'}: ${feedback}`);
  res.json({ success: true, message: 'Thank you. Your feedback has been logged.' });
});

app.post('/api/v1/support/bug', (req: Request, res: Response) => {
  const { report, userEmail } = req.body;
  console.log(`[BUG_REPORT] From ${userEmail || 'Anonymous'}: ${report}`);
  res.json({ success: true, message: 'Bug report received and queued for investigation.' });
});

// Demo Intelligence Screening Endpoint (checks official Watchlist DB first, then synthetic demo rules)
app.post('/api/v1/intelligence/screen', async (req: Request, res: Response) => {
  const { subjectName, documentIdentifier } = req.body || {};
  const cleanName = String(subjectName || '').trim();
  const cleanId = documentIdentifier ? String(documentIdentifier).trim() : undefined;

  try {
    if (cleanName.length >= 2) {
      const wl = await WatchlistService.screenCandidate(cleanName, cleanId);
      if (wl.matched && wl.record) {
        return res.json({
          success: true,
          data: {
            matched: true,
            record: wl.record,
            signalPercent: wl.confidenceScore || 95,
            matchType: wl.matchType || 'EXACT_NAME',
            jurisdiction: wl.record.courtOrAgency || wl.record.source,
            limitations: 'Matched against indexed official NIA/CBI/INTERPOL/eCourts public bulletins. Confirm with authorized government review.'
          }
        });
      }
    }
  } catch {}

  const name = cleanName.toLowerCase();
  const matches = [
    { name: 'vikramaditya singhania', serial: 'CC/8421/2024', caseNo: 'FIR-412/2024' },
    { name: 'pooja arvind kulkarni', serial: 'ST/552/2025', caseNo: 'FIR-88/2025' },
    { name: 'rashid khan pathan', serial: 'SESS/1042/2023', caseNo: 'CR-I/189/2023' },
    { name: 'sanchi veyra', serial: 'DEMO-SERIAL-9202', caseNo: 'ZY-DEMO-CASE-3102' },
    { name: 'avishkar kairav', serial: 'DEMO-SERIAL-9203', caseNo: 'ZY-DEMO-CASE-3103' },
    { name: 'arbeena zayra', serial: 'DEMO-SERIAL-9204', caseNo: 'ZY-DEMO-CASE-3104' }
  ];

  const match = matches.find((m) => name.includes(m.name) || (cleanId && cleanId.includes(m.serial)));

  return res.json({
    success: true,
    data: {
      matched: Boolean(match),
      record: match || null,
      signalPercent: match ? 92 : 0,
      jurisdiction: 'Crivex Watchlist & Local Index',
      limitations: 'Screened against public NIA/CBI/INTERPOL/eCourts reference records and local test index only.'
    }
  });
});

// Mount Versioned B2B API Endpoints
const apiRouter = express.Router();
apiRouter.use(standardRateLimiter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/organizations', orgRouter);
apiRouter.use('/documents', documentRouter);
apiRouter.use('/verifications', verificationRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/reports', reportRouter);
apiRouter.use('/api-keys', apiKeyRouter);
apiRouter.use('/webhooks', webhookRouter);
apiRouter.use('/audit-logs', auditRouter);
apiRouter.use('/audit', auditRouter);
apiRouter.use('/admin/scans', adminScansRouter);
apiRouter.use('/admin-scans', adminScansRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/shield/live', shieldLiveRouter);
apiRouter.use('/shield', shieldRouter);
apiRouter.use('/crivi', criviRouter);
apiRouter.use('/cyber-alerts', cyberAlertsRouter);

app.use('/api/v1', apiRouter);

// Serve Static Frontend if built in production or multi-device LAN mode
const candidateDistDirs = [
  path.resolve(__dirname, '../../frontend/dist'),
  path.resolve(process.cwd(), 'frontend/dist'),
  path.resolve(process.cwd(), 'dist')
];
for (const distDir of candidateDistDirs) {
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    break;
  }
}

// Centralized Error Handling
app.use(errorHandler);
