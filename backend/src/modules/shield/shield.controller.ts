import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { shieldService } from './shield.service';
import { prisma } from '../../prisma';
import { authenticateJwt } from '../../middleware/auth.middleware';
import { requireTenant } from '../../middleware/tenant.middleware';
import { requireRole } from '../../middleware/rbac.middleware';

export const shieldRouter = Router();

// Middleware: Verify API Key (for external agent ingestion) OR Allow Session/Anon for Demo/App
const verifyApiKeyOrAllowSession = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const apiKeyHeader = req.get('x-api-key');
  if (req.organizationId) {
    (req as any).shieldOrgId = req.organizationId;
    return next();
  }

  if (apiKeyHeader) {
    const keyHash = crypto.createHash('sha256').update(apiKeyHeader.trim()).digest('hex');
    const keyRecord = await prisma.shieldApiKey.findUnique({
      where: { keyHash }
    });

    if (!keyRecord || keyRecord.revokedAt) {
      res.status(401).json({
        success: false,
        error: 'Invalid or revoked Shield API key'
      });
      return;
    }

    // Update lastUsedAt timestamp asynchronously
    prisma.shieldApiKey
      .update({
        where: { id: keyRecord.id },
        data: { lastUsedAt: new Date() }
      })
      .catch(() => {});

    (req as any).shieldOrgId = keyRecord.organizationId;
    return next();
  }

  // Otherwise fallback to existing user context or demo org
  (req as any).shieldOrgId = req.organizationId;
  next();
};

/**
 * 1. Overview Dashboard Metrics
 * GET /api/v1/shield/overview?range=24
 */
shieldRouter.get('/overview', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rangeHours = parseInt(req.query.range as string, 10) || 24;
    const orgId = req.organizationId;
    const data = await shieldService.getOverview(orgId, rangeHours);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

/**
 * 2. Event Ingestion API
 * POST /api/v1/shield/events
 */
shieldRouter.post('/events', verifyApiKeyOrAllowSession, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const events = Array.isArray(req.body) ? req.body : req.body.events;
    if (!events || !Array.isArray(events)) {
      res.status(400).json({
        success: false,
        error: "Body must contain an array of events or an 'events' array property."
      });
      return;
    }

    const orgId = (req as any).shieldOrgId;
    const result = await shieldService.ingestEvents(orgId, events);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * 2b. Raw Unstructured Log Ingestion API
 * POST /api/v1/shield/logs/raw
 * POST /api/v1/shield/logs/upload
 */
const rawLogHandler = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    let rawText = '';
    if (typeof req.body === 'string') {
      rawText = req.body;
    } else if (req.body && typeof req.body === 'object') {
      rawText = req.body.rawLogs || req.body.logs || req.body.content || '';
    }

    if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
      res.status(400).json({
        success: false,
        error: "Body must contain raw log text (e.g., auth.log, nginx access.log, syslog, or JSON lines) in 'rawLogs' or text body."
      });
      return;
    }

    const host = (req.body && req.body.host) || (req.query.host as string) || 'server-01';
    const source = (req.body && req.body.source) || (req.query.source as string) || 'Raw Log Ingestion';
    const orgId = (req as any).shieldOrgId;

    const result = await shieldService.ingestRawLogs(orgId, rawText, host, source);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
};

shieldRouter.post('/logs/raw', verifyApiKeyOrAllowSession, rawLogHandler);
shieldRouter.post('/logs/upload', verifyApiKeyOrAllowSession, rawLogHandler);

/**
 * 3. Log Explorer & Event Search
 * GET /api/v1/shield/logs
 * GET /api/v1/shield/events
 */
const logsHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = req.query.q as string | undefined;
    const severity = req.query.severity as string | undefined;
    const source = req.query.source as string | undefined;
    const rangeHours = parseInt(req.query.range as string, 10) || 24;
    const limit = parseInt(req.query.limit as string, 10) || 100;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    const orgId = req.organizationId;

    const data = await shieldService.getLogs({
      organizationId: orgId,
      query,
      severity,
      source,
      rangeHours,
      limit,
      offset
    });

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

shieldRouter.get('/logs', logsHandler);
shieldRouter.get('/events', logsHandler);

/**
 * 4. Threat Reconstruction Timeline
 * GET /api/v1/shield/reconstruction/:ip
 */
shieldRouter.get('/reconstruction/:ip', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { ip } = req.params;
    const orgId = req.organizationId;
    const data = await shieldService.reconstructTimeline(orgId, ip);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

/**
 * 5. Incident Management
 * GET /api/v1/shield/incidents
 * POST /api/v1/shield/incidents
 * PATCH /api/v1/shield/incidents/:id
 */
shieldRouter.get('/incidents', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.organizationId;
    const data = await shieldService.getIncidents(orgId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

shieldRouter.post('/incidents', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, severity, rootIp, owner } = req.body;
    if (!title || !severity) {
      res.status(400).json({ success: false, error: 'Missing title or severity' });
      return;
    }
    const orgId = req.organizationId;
    const incident = await shieldService.createIncident(orgId, { title, severity, rootIp, owner });
    res.status(201).json({ success: true, data: incident });
  } catch (err) {
    next(err);
  }
});

shieldRouter.patch('/incidents/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { status, owner, resolution, note } = req.body;
    const orgId = req.organizationId;
    const updated = await shieldService.updateIncident(orgId, id, { status, owner, resolution, note });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * 6. Investigations
 * GET /api/v1/shield/investigations
 * POST /api/v1/shield/investigations
 * POST /api/v1/shield/investigations/:id/notes
 * PATCH /api/v1/shield/investigations/:id
 */
shieldRouter.get('/investigations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.organizationId;
    const data = await shieldService.getInvestigations(orgId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

shieldRouter.post('/investigations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, relatedIp, eventIds, initialNote } = req.body;
    if (!title) {
      res.status(400).json({ success: false, error: 'Title is required' });
      return;
    }
    const orgId = req.organizationId;
    const inv = await shieldService.createInvestigation(orgId, { title, relatedIp, eventIds, initialNote });
    res.status(201).json({ success: true, data: inv });
  } catch (err) {
    next(err);
  }
});

shieldRouter.post('/investigations/:id/notes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { content, authorName } = req.body;
    if (!content) {
      res.status(400).json({ success: false, error: 'Content is required' });
      return;
    }
    const orgId = req.organizationId;
    const note = await shieldService.addInvestigationNote(orgId, id, content, authorName);
    res.status(201).json({ success: true, data: note });
  } catch (err) {
    next(err);
  }
});

shieldRouter.patch('/investigations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const orgId = req.organizationId;
    const inv = await shieldService.updateInvestigationStatus(orgId, id, status);
    res.json({ success: true, data: inv });
  } catch (err) {
    next(err);
  }
});

/**
 * 7. Threat Intelligence
 * GET /api/v1/shield/intel?q=
 */
shieldRouter.get('/intel', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = req.query.q as string | undefined;
    const orgId = req.organizationId;
    const data = await shieldService.getThreatIntel(orgId, query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

/**
 * 8. Integrations
 * GET /api/v1/shield/integrations
 * POST /api/v1/shield/integrations
 */
shieldRouter.get('/integrations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.organizationId;
    const data = await shieldService.getIntegrations(orgId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

shieldRouter.post('/integrations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, status, config } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: 'Integration name is required' });
      return;
    }
    const orgId = req.organizationId;
    const result = await shieldService.updateIntegration(orgId, name, status || 'WAITING_FOR_EVENTS', config);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

/**
 * 9. Cryptographic API Key Management
 * GET /api/v1/shield/keys
 * POST /api/v1/shield/keys
 * DELETE /api/v1/shield/keys/:id
 */
shieldRouter.get('/keys', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.organizationId;
    const data = await shieldService.getApiKeys(orgId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

shieldRouter.post('/keys', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name } = req.body;
    const orgId = req.organizationId;
    const keyData = await shieldService.generateApiKey(orgId, name);
    res.status(201).json({ success: true, data: keyData });
  } catch (err) {
    next(err);
  }
});

shieldRouter.delete('/keys/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const orgId = req.organizationId;
    const result = await shieldService.revokeApiKey(orgId, id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

/**
 * 10. Reports Export
 * GET /api/v1/shield/reports?type=Security summary&format=json&range=24
 */
shieldRouter.get('/reports', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reportType = (req.query.type as string) || 'Security summary';
    const rangeHours = parseInt(req.query.range as string, 10) || 24;
    const format = (req.query.format as string) === 'csv' ? 'csv' : 'json';
    const orgId = req.organizationId;

    const report = await shieldService.generateReport(orgId, reportType, rangeHours, format);
    res.setHeader('Content-Type', report.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${report.filename}"`);
    res.send(report.content);
  } catch (err) {
    next(err);
  }
});


// Authenticated workspaces use the same operations with a verified organization.
export const shieldLiveRouter = Router();
const manageKeys = requireRole(['OWNER', 'ADMIN']);
const writeWorkspace = requireRole(['OWNER', 'ADMIN', 'ANALYST', 'REVIEWER']);

shieldLiveRouter.use((req, res, next) => {
  const ingestion = req.method === 'POST' && ['/events', '/logs/raw', '/logs/upload'].includes(req.path);
  if (ingestion && req.get('x-api-key')) {
    void verifyApiKeyOrAllowSession(req, res, () => {
      const organizationId = (req as any).shieldOrgId as string | undefined;
      if (!organizationId) {
        res.status(401).json({ success: false, error: 'An organization ingestion key is required.' });
        return;
      }
      req.organizationId = organizationId;
      next();
    }).catch(next);
    return;
  }

  void authenticateJwt(req, res, () => {
    void requireTenant(req, res, () => {
      if (req.path === '/keys' || req.path.startsWith('/keys/')) {
        manageKeys(req, res, next);
      } else if (req.method === 'GET' || req.method === 'HEAD') {
        next();
      } else {
        writeWorkspace(req, res, next);
      }
    }).catch(next);
  }).catch(next);
});
shieldLiveRouter.use(shieldRouter);
