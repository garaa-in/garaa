import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { CyberAlertsService } from './cyberAlerts.service';

export const cyberAlertsRouter = Router();

const cyberAlertsRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many cyber alert requests. Please wait a moment.'
  }
});

cyberAlertsRouter.get('/telemetry', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: CyberAlertsService.getTelemetry(req)
  });
});

cyberAlertsRouter.get('/recent', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: CyberAlertsService.getTelemetry(req)
  });
});

cyberAlertsRouter.post('/dispatch', cyberAlertsRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const entry = await CyberAlertsService.dispatchAlert(req.body, req);
    res.json({
      success: true,
      data: entry
    });
  } catch (err) {
    next(err);
  }
});
