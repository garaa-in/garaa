import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';

describe('Cyber Alerts Telemetry & Dispatch API', () => {
  it('captures client IP telemetry via forwarded proxy headers', async () => {
    const res = await request(app)
      .get('/api/v1/cyber-alerts/telemetry')
      .set('X-Forwarded-For', '203.0.113.88, 10.0.0.1')
      .set('X-Vercel-IP-City', 'Mumbai')
      .set('X-Vercel-IP-Country', 'IN');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.detectedIp).toBe('203.0.113.88');
    expect(res.body.data.targetPhone).toBe('+918591250390');
    expect(res.body.data.geoHint).toContain('Mumbai');
  });

  it('dispatches structured Cyber Team alert to +918591250390 with user info and client IP', async () => {
    const res = await request(app)
      .post('/api/v1/cyber-alerts/dispatch')
      .set('X-Forwarded-For', '198.51.100.42')
      .send({
        subjectName: 'Vijay Vittal Mallya',
        dob: '18/12/1955',
        documentType: 'Permanent Account Number (PAN) Card',
        documentNumber: 'TESTPAN001A',
        matchConfidence: 96,
        recordId: 'CBI-RC-03-2016',
        caseNumber: 'CNR: MHCC020068672017',
        offenseCategory: 'Fugitive Economic Offender / PMLA',
        sourceDatabase: 'eCourts Services NJDG / Enforcement Directorate',
        targetPhone: '8591250390',
        operatorName: 'Parth Admin',
        triggerType: 'auto-ocr'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const data = res.body.data;
    expect(data.targetPhone).toBe('+918591250390');
    expect(data.capturedIp).toBe('198.51.100.42');
    expect(data.smsMessage).toContain('Vijay Vittal Mallya');
    expect(data.smsMessage).toContain('198.51.100.42');
    expect(data.smsMessage).toContain('Parth Admin');
    expect(data.smsMessage).toContain('MHCC020068672017');
    expect(['audit-queue', 'sinch-sms', 'fast2sms', 'twilio-sms', 'webhook']).toContain(data.deliveryChannel);
  });

  it('rejects empty dispatch payloads via Zod validation', async () => {
    const res = await request(app)
      .post('/api/v1/cyber-alerts/dispatch')
      .send({ subjectName: '' });

    expect(res.status).toBe(400);
  });
});
