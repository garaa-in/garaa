import { Request } from 'express';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service';

export const dispatchCyberAlertSchema = z.object({
  subjectName: z.string().trim().min(1).max(160),
  dob: z.string().trim().max(60).optional().default('Not detected'),
  documentType: z.string().trim().max(100).optional().default('Identity Document'),
  documentNumber: z.string().trim().max(80).optional().default('Not detected'),
  matchConfidence: z.number().min(0).max(100).optional().default(0),
  recordId: z.string().trim().max(80).optional().default('NONE'),
  caseNumber: z.string().trim().max(140).optional().default(''),
  offenseCategory: z.string().trim().max(320).optional().default('Watchlist Flag'),
  sourceDatabase: z.string().trim().max(180).optional().default('Crivex Watchlist Index'),
  sourceUrl: z.string().trim().max(300).optional().default(''),
  targetPhone: z.string().trim().max(24).optional().default('8591250390'),
  operatorName: z.string().trim().max(120).optional().default('Crivex Workspace User'),
  operatorEmail: z.string().trim().max(140).optional().default(''),
  deviceSummary: z.string().trim().max(180).optional().default(''),
  scanSource: z.string().trim().max(80).optional().default('Cyber Intelligence'),
  triggerType: z.enum(['auto-ocr', 'manual']).optional().default('manual'),
  reportedClientIp: z.string().trim().max(64).optional().default('')
});

export interface CyberAlertLogEntry {
  alertId: string;
  createdAt: string;
  timestampIst: string;
  targetPhone: string;
  subjectName: string;
  documentType: string;
  documentNumber: string;
  recordId: string;
  matchConfidence: number;
  capturedIp: string;
  geoHint: string;
  userAgent: string;
  triggerType: 'auto-ocr' | 'manual';
  smsMessage: string;
  smsSent: boolean;
  deliveryChannel: 'sinch-sms' | 'fast2sms' | 'twilio-sms' | 'webhook' | 'audit-queue';
  providerStatus: string;
  statusNote: string;
}

const RECENT_ALERTS: CyberAlertLogEntry[] = [];
const MAX_RECENT_ALERTS = 40;

export function normalizeIndianPhone(raw: string): { e164: string; local10: string } {
  const digits = String(raw || '8591250390').replace(/\D/g, '');
  if (digits.length === 10) {
    return { e164: `+91${digits}`, local10: digits };
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return { e164: `+${digits}`, local10: digits.slice(2) };
  }
  return { e164: '+918591250390', local10: '8591250390' };
}

export function extractClientTelemetry(req: Request, reportedClientIp?: string) {
  const hdr = (name: string): string => {
    const val = req.headers[name.toLowerCase()];
    if (Array.isArray(val)) return String(val[0] || '').trim();
    return String(val || '').trim();
  };

  const candidates = [
    hdr('x-vercel-forwarded-for'),
    hdr('cf-connecting-ip'),
    hdr('x-real-ip'),
    hdr('x-forwarded-for'),
    reportedClientIp || '',
    req.ip || '',
    req.socket?.remoteAddress || ''
  ];

  let capturedIp = 'Unavailable';
  for (const raw of candidates) {
    if (!raw) continue;
    const first = raw.split(',')[0].trim().replace(/^::ffff:/i, '');
    if (first && first !== '::1' && first !== '127.0.0.1') {
      capturedIp = first;
      break;
    }
    if (capturedIp === 'Unavailable' && first) {
      capturedIp = first;
    }
  }

  const city = hdr('x-vercel-ip-city') ? decodeURIComponent(hdr('x-vercel-ip-city')) : '';
  const region = hdr('x-vercel-ip-country-region');
  const country = hdr('x-vercel-ip-country');
  const geoHint = [city, region, country].filter(Boolean).join(', ') || 'IP-Resolved Network Edge';
  const userAgent = (hdr('user-agent') || 'Unknown Browser').slice(0, 180);

  return { capturedIp, geoHint, userAgent };
}

function formatIstTimestamp(date = new Date()): string {
  try {
    return date.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'medium',
      hour12: true
    }) + ' IST';
  } catch {
    return date.toISOString();
  }
}

export function isSmsCarrierConfigured(): boolean {
  const sinchPlan = (process.env.SINCH_SERVICE_PLAN_ID || process.env.SINCH_PROJECT_ID || '').trim();
  const sinchToken = (process.env.SINCH_API_TOKEN || '').trim();
  const fast2sms = (process.env.FAST2SMS_API_KEY || '').trim();
  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioAuth = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const webhook = (process.env.CYBER_ALERT_WEBHOOK_URL || '').trim();
  return Boolean((sinchPlan && sinchToken) || fast2sms || (twilioSid && twilioAuth) || webhook);
}

async function sendViaConfiguredTransport(phone: { e164: string; local10: string }, message: string, payloadObj: Record<string, unknown>) {
  // 1. Sinch XMS SMS API
  const sinchPlan = (process.env.SINCH_SERVICE_PLAN_ID || process.env.SINCH_PROJECT_ID || '').trim();
  const sinchToken = (process.env.SINCH_API_TOKEN || '').trim();
  const sinchFrom = (process.env.SINCH_FROM_NUMBER || '').trim();
  const sinchRegion = (process.env.SINCH_REGION || 'us').trim();
  if (sinchPlan && sinchToken && sinchFrom) {
    try {
      const resp = await fetch(`https://${sinchRegion}.sms.api.sinch.com/xms/v1/${encodeURIComponent(sinchPlan)}/batches`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sinchToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: sinchFrom,
          to: [phone.e164],
          body: message
        })
      });
      if (resp.ok) {
        return {
          smsSent: true,
          deliveryChannel: 'sinch-sms' as const,
          providerStatus: `DISPATCHED_HTTP_${resp.status}`,
          statusNote: `Live SMS delivered to ${phone.e164} via Sinch XMS SMS.`
        };
      }
      const errText = await resp.text().catch(() => '');
      return {
        smsSent: false,
        deliveryChannel: 'audit-queue' as const,
        providerStatus: `SINCH_HTTP_${resp.status}`,
        statusNote: `Sinch SMS returned HTTP ${resp.status}. Alert logged cleanly in Cyber Audit Queue. ${errText.slice(0, 120)}`
      };
    } catch (err: any) {
      return {
        smsSent: false,
        deliveryChannel: 'audit-queue' as const,
        providerStatus: 'SINCH_NETWORK_ERROR',
        statusNote: `Sinch SMS transport failed (${err?.message || 'network error'}). Alert logged in Cyber Audit Queue.`
      };
    }
  }

  // 2. Fast2SMS (India quick-SMS gateway)
  const fast2smsKey = (process.env.FAST2SMS_API_KEY || '').trim();
  if (fast2smsKey) {
    try {
      const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2smsKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          route: 'q',
          message,
          language: 'english',
          flash: 0,
          numbers: phone.local10
        })
      });
      if (resp.ok) {
        return {
          smsSent: true,
          deliveryChannel: 'fast2sms' as const,
          providerStatus: `DISPATCHED_HTTP_${resp.status}`,
          statusNote: `Live SMS delivered to ${phone.e164} via Fast2SMS.`
        };
      }
      return {
        smsSent: false,
        deliveryChannel: 'audit-queue' as const,
        providerStatus: `FAST2SMS_HTTP_${resp.status}`,
        statusNote: `Fast2SMS returned HTTP ${resp.status}. Alert saved to Cyber Audit Queue.`
      };
    } catch (err: any) {
      return {
        smsSent: false,
        deliveryChannel: 'audit-queue' as const,
        providerStatus: 'FAST2SMS_NETWORK_ERROR',
        statusNote: `Fast2SMS request failed (${err?.message || 'network'}). Alert saved to Cyber Audit Queue.`
      };
    }
  }

  // 3. Twilio Programmable Messaging
  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioAuth = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();
  if (twilioSid && twilioAuth && twilioFrom) {
    try {
      const form = new URLSearchParams({
        To: phone.e164,
        From: twilioFrom,
        Body: message
      });
      const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${twilioSid}:${twilioAuth}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: form.toString()
      });
      if (resp.ok) {
        return {
          smsSent: true,
          deliveryChannel: 'twilio-sms' as const,
          providerStatus: `DISPATCHED_HTTP_${resp.status}`,
          statusNote: `Live SMS delivered to ${phone.e164} via Twilio.`
        };
      }
      return {
        smsSent: false,
        deliveryChannel: 'audit-queue' as const,
        providerStatus: `TWILIO_HTTP_${resp.status}`,
        statusNote: `Twilio returned HTTP ${resp.status}. Alert saved to Cyber Audit Queue.`
      };
    } catch (err: any) {
      return {
        smsSent: false,
        deliveryChannel: 'audit-queue' as const,
        providerStatus: 'TWILIO_NETWORK_ERROR',
        statusNote: `Twilio transport error (${err?.message || 'network'}). Alert saved to Cyber Audit Queue.`
      };
    }
  }

  // 4. Webhook forwarder (Slack / Teams / Cyber SOC endpoint)
  const webhookUrl = (process.env.CYBER_ALERT_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: message, ...payloadObj })
      });
      if (resp.ok) {
        return {
          smsSent: false,
          deliveryChannel: 'webhook' as const,
          providerStatus: `WEBHOOK_HTTP_${resp.status}`,
          statusNote: `Alert pushed to Cyber SOC webhook for ${phone.e164}; add SMS carrier keys for direct cellular SMS.`
        };
      }
    } catch {}
  }

  return {
    smsSent: false,
    deliveryChannel: 'audit-queue' as const,
    providerStatus: 'SMS_PROVIDER_NOT_CONFIGURED',
    statusNote: `Cyber Alert logged cleanly with IP telemetry for ${phone.e164}. Configure SINCH_API_TOKEN / FAST2SMS_API_KEY / TWILIO_* on Render or Vercel to enable live carrier SMS delivery.`
  };
}

export class CyberAlertsService {
  public static getTelemetry(req: Request) {
    const telemetry = extractClientTelemetry(req);
    return {
      detectedIp: telemetry.capturedIp,
      geoHint: telemetry.geoHint,
      userAgent: telemetry.userAgent,
      smsProviderConfigured: isSmsCarrierConfigured(),
      targetPhone: '+918591250390',
      recentAlerts: RECENT_ALERTS.slice(0, 12)
    };
  }

  public static async dispatchAlert(rawBody: unknown, req: Request): Promise<CyberAlertLogEntry> {
    const data = dispatchCyberAlertSchema.parse(rawBody);
    const phone = normalizeIndianPhone(data.targetPhone);
    const telemetry = extractClientTelemetry(req, data.reportedClientIp);
    const now = new Date();
    const timestampIst = formatIstTimestamp(now);
    const alertId = `CYB-ALT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;

    const smsLines = [
      `CRIVEX CYBER TEAM ALERT [${alertId}]`,
      `Subject: ${data.subjectName} (DOB: ${data.dob || 'N/A'})`,
      `Doc: ${data.documentType} | ID: ${data.documentNumber || 'N/A'}`,
      `Match: ${data.matchConfidence}% | Record: ${data.recordId}${data.caseNumber ? ` (${data.caseNumber})` : ''}`,
      `Offense: ${data.offenseCategory.slice(0, 120)}`,
      `Source: ${data.sourceDatabase}`,
      `User: ${data.operatorName}${data.operatorEmail ? ` <${data.operatorEmail}>` : ''}`,
      `Client IP: ${telemetry.capturedIp} (${telemetry.geoHint})`,
      `Device: ${(data.deviceSummary || telemetry.userAgent).slice(0, 90)}`,
      `Time: ${timestampIst}`
    ];
    const smsMessage = smsLines.join('\n');

    const delivery = await sendViaConfiguredTransport(phone, smsMessage, {
      alertId,
      targetPhone: phone.e164,
      subjectName: data.subjectName,
      documentType: data.documentType,
      documentNumber: data.documentNumber,
      matchConfidence: data.matchConfidence,
      recordId: data.recordId,
      caseNumber: data.caseNumber,
      sourceDatabase: data.sourceDatabase,
      capturedIp: telemetry.capturedIp,
      geoHint: telemetry.geoHint,
      operatorName: data.operatorName,
      timestampIst
    });

    const entry: CyberAlertLogEntry = {
      alertId,
      createdAt: now.toISOString(),
      timestampIst,
      targetPhone: phone.e164,
      subjectName: data.subjectName,
      documentType: data.documentType,
      documentNumber: data.documentNumber,
      recordId: data.recordId,
      matchConfidence: data.matchConfidence,
      capturedIp: telemetry.capturedIp,
      geoHint: telemetry.geoHint,
      userAgent: telemetry.userAgent,
      triggerType: data.triggerType,
      smsMessage,
      smsSent: delivery.smsSent,
      deliveryChannel: delivery.deliveryChannel,
      providerStatus: delivery.providerStatus,
      statusNote: delivery.statusNote
    };

    RECENT_ALERTS.unshift(entry);
    if (RECENT_ALERTS.length > MAX_RECENT_ALERTS) {
      RECENT_ALERTS.length = MAX_RECENT_ALERTS;
    }

    await AuditService.log({
      action: 'CYBER_TEAM_ALERT_DISPATCHED',
      resource: 'CyberIntelligence',
      resourceId: alertId,
      ipAddress: telemetry.capturedIp,
      userAgent: telemetry.userAgent,
      outcome: delivery.smsSent ? 'SUCCESS' : 'FAILURE',
      metadata: {
        targetPhone: phone.e164,
        recordId: data.recordId,
        matchConfidence: data.matchConfidence,
        deliveryChannel: delivery.deliveryChannel,
        providerStatus: delivery.providerStatus,
        triggerType: data.triggerType
      }
    });

    return entry;
  }
}
