import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { config } from '../../config';
import { prisma } from '../../prisma';
import { AuditService } from '../audit/audit.service';
import { CriviAuthContext, CriviService, validateActionConfirmation } from './crivi.service';

export const criviRouter = Router();

const criviRateLimiter = rateLimit({
  windowMs: config.criviRateLimitWindowMs,
  max: config.criviRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many Crivi AI requests. Please wait a moment before asking again.'
  }
});

/**
 * Resolves verified JWT + tenant membership when Authorization header is present,
 * cleanly falling back to unauthenticated workspace mode without exposing tenant data.
 */
async function resolveOptionalAuthContext(req: Request): Promise<CriviAuthContext> {
  const base: CriviAuthContext = {
    isAuthenticated: false,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent']
  };
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return base;
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as { userId?: string };
    if (!decoded?.userId) return base;
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, fullName: true, systemRole: true }
    });
    if (!user) return base;
    const requestedOrgId = (req.headers['x-organization-id'] as string) || undefined;
    const membership = requestedOrgId
      ? await prisma.organizationMember.findUnique({
          where: { organizationId_userId: { organizationId: requestedOrgId, userId: user.id } },
          select: { organizationId: true, role: true, status: true }
        })
      : await prisma.organizationMember.findFirst({
          where: { userId: user.id, status: 'ACTIVE' },
          select: { organizationId: true, role: true, status: true }
        });

    if (!membership || membership.status !== 'ACTIVE') {
      return { ...base, userId: user.id, userName: user.fullName, systemRole: user.systemRole, isAuthenticated: false };
    }
    return {
      ...base,
      userId: user.id,
      userName: user.fullName,
      systemRole: user.systemRole,
      organizationId: membership.organizationId,
      orgRole: membership.role,
      isAuthenticated: true
    };
  } catch {
    return base;
  }
}

criviRouter.get('/capabilities', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: CriviService.getCapabilities()
  });
});

criviRouter.post('/query', criviRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authCtx = await resolveOptionalAuthContext(req);
    const result = await CriviService.handleQuery(req.body, authCtx);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

criviRouter.post('/tts', criviRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await CriviService.synthesizeSpeech(req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

criviRouter.post('/confirm-action', criviRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authCtx = await resolveOptionalAuthContext(req);
    const confirmed = validateActionConfirmation(req.body);
    await AuditService.log({
      organizationId: authCtx.organizationId || null,
      userId: authCtx.userId || null,
      action: confirmed.approved ? 'CRIVI_ACTION_CONFIRMED' : 'CRIVI_ACTION_CANCELLED',
      resource: 'CriviAI',
      resourceId: confirmed.action,
      ipAddress: authCtx.ipAddress || null,
      userAgent: authCtx.userAgent || null,
      outcome: confirmed.approved ? 'SUCCESS' : 'FAILURE',
      metadata: { pageId: confirmed.pageId || 'unknown' }
    });
    res.json({
      success: true,
      data: {
        action: confirmed.action,
        approved: confirmed.approved
      }
    });
  } catch (err) {
    next(err);
  }
});

criviRouter.delete('/session/:sessionId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authCtx = await resolveOptionalAuthContext(req);
    CriviService.clearSession(authCtx, req.params.sessionId);
    res.json({ success: true, data: { cleared: true } });
  } catch (err) {
    next(err);
  }
});
