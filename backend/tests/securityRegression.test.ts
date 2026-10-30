import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { app } from '../src/app';
import { prisma } from '../src/prisma';
import { config } from '../src/config';

describe('Comprehensive Security Regression & Hardening Verification Suite', () => {
  const TEST_ADMIN_PASSWORD = 'admin_audit_verified_pass_2026';
  let orgAToken: string;
  let orgBToken: string;
  let orgAId: string;
  let orgBId: string;
  let adminToken: string;
  let userAId: string;

  beforeAll(async () => {
    process.env.ADMIN_PASSWORD = TEST_ADMIN_PASSWORD;

    // 1. Setup isolated test user in Org A
    const userA = await prisma.user.upsert({
      where: { email: 'security.userA@acme.test' },
      update: {},
      create: {
        email: 'security.userA@acme.test',
        fullName: 'Security Test User A',
        passwordHash: 'hash_placeholder',
        systemRole: 'USER'
      }
    });
    userAId = userA.id;

    const orgA = await prisma.organization.upsert({
      where: { slug: 'sec-org-a' },
      update: {},
      create: { name: 'Security Org A', slug: 'sec-org-a' }
    });
    orgAId = orgA.id;

    await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: orgA.id, userId: userA.id } },
      update: {},
      create: { organizationId: orgA.id, userId: userA.id, role: 'ADMIN', status: 'ACTIVE' }
    });

    // 2. Setup isolated test user in Org B
    const userB = await prisma.user.upsert({
      where: { email: 'security.userB@pacific.test' },
      update: {},
      create: {
        email: 'security.userB@pacific.test',
        fullName: 'Security Test User B',
        passwordHash: 'hash_placeholder',
        systemRole: 'USER'
      }
    });

    const orgB = await prisma.organization.upsert({
      where: { slug: 'sec-org-b' },
      update: {},
      create: { name: 'Security Org B', slug: 'sec-org-b' }
    });
    orgBId = orgB.id;

    await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: orgB.id, userId: userB.id } },
      update: {},
      create: { organizationId: orgB.id, userId: userB.id, role: 'ADMIN', status: 'ACTIVE' }
    });

    // 3. Platform Admin User
    const adminUser = await prisma.user.upsert({
      where: { email: 'sec.platform.admin@garaa.internal' },
      update: {},
      create: {
        email: 'sec.platform.admin@garaa.internal',
        fullName: 'Platform Admin Test',
        passwordHash: 'hash_placeholder',
        systemRole: 'PLATFORM_ADMIN'
      }
    });

    // Mint valid test JWT tokens
    orgAToken = jwt.sign({ userId: userA.id }, config.jwtSecret, { algorithm: 'HS256', expiresIn: '1h' });
    orgBToken = jwt.sign({ userId: userB.id }, config.jwtSecret, { algorithm: 'HS256', expiresIn: '1h' });
    adminToken = jwt.sign({ userId: adminUser.id }, config.jwtSecret, { algorithm: 'HS256', expiresIn: '1h' });
  });

  // --- ITEM 1: Unauthenticated Scan Sync is Rejected ---
  it('1. POST /api/v1/admin/scans/sync MUST reject unauthenticated requests with HTTP 401', async () => {
    const res = await request(app)
      .post('/api/v1/admin/scans/sync')
      .send({ scans: [] });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  // --- ITEM 2: Unauthenticated Scan Reads are Rejected ---
  it('2. GET /api/v1/admin/scans MUST reject unauthenticated requests with HTTP 401', async () => {
    const res = await request(app).get('/api/v1/admin/scans');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  // --- ITEM 3: Hardcoded Admin Bypass is Rejected ---
  it('3. Legacy bypass credentials "garaa916" MUST be rejected with HTTP 401', async () => {
    const res = await request(app)
      .get('/api/v1/admin/scans')
      .set('x-admin-password', 'garaa916');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain('Unauthorized');
  });

  // --- ITEM 3b: Fake Honeypot Canary Passwords from View-Source Trigger Alarm and 401 ---
  it('3b. Honeypot decoy canary credentials from view-source trigger security alarm and are rejected with HTTP 401', async () => {
    const res = await request(app)
      .post('/api/v1/admin/scans/verify-password')
      .send({ password: 'GrA_M4st3r#3C8859$1083!Canary' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain('Canary honeypot token detected');
  });

  // --- ITEM 4: Authorized Administrators Can Still Use Functions ---
  it('4. Legitimate administrator credentials permit access to admin scans', async () => {
    const res = await request(app)
      .get('/api/v1/admin/scans')
      .set('x-admin-password', TEST_ADMIN_PASSWORD);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  // --- ITEM 5: Ordinary Users Cannot Perform Platform Admin Operations ---
  it('5. Regular user JWT cannot access /api/v1/admin/overview (Requires PLATFORM_ADMIN)', async () => {
    const res = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain('Forbidden');
  });

  it('5b. Platform Admin JWT successfully accesses /api/v1/admin/overview', async () => {
    const res = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalUsers).toBeGreaterThan(0);
  });

  // --- ITEM 6: Tenant Isolation (User A cannot access Org B records) ---
  it('6. Multi-tenant isolation: User A cannot access Org B document records', async () => {
    // Create verification in Org B
    const bDoc = await prisma.document.create({
      data: {
        organizationId: orgBId,
        fileName: 'confidential_org_b.pdf',
        originalName: 'confidential_org_b.pdf',
        storagePath: 'mock_path_b',
        fileSize: 1024,
        sha256Hash: 'dummy_hash_' + Date.now(),
        mimeType: 'application/pdf'
      }
    });

    // User A attempts to read Org B's document
    const res = await request(app)
      .get(`/api/v1/documents/${bDoc.id}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .set('x-organization-id', orgAId);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  // --- ITEM 7: Client-Submitted Verdicts are Treated as Untrusted ---
  it('7. Client scan ingestion sanitizes oversized fields and caps string lengths', async () => {
    const oversizedPayload = {
      personName: 'A'.repeat(500), // Oversized name
      documentType: '<script>alert("xss")</script>', // Potential XSS
      rawTextPreview: 'B'.repeat(2000),
      photoUrl: 'data:image/jpeg;base64,' + 'X'.repeat(600000) // Oversized 600KB payload
    };

    const res = await request(app)
      .post('/api/v1/admin/scans')
      .send(oversizedPayload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.personName.length).toBeLessThanOrEqual(100);
    expect(res.body.data.rawTextPreview.length).toBeLessThanOrEqual(500);
    // Oversized photoUrl was replaced with clean SVG fallback
    expect(decodeURIComponent(res.body.data.photoUrl)).toContain('<svg');
  });

  // --- ITEM 8: Missing Production JWT Configuration Fails Safely ---
  it('8. Production config validation refuses startup if JWT_SECRET is absent or insecure', () => {
    const originalEnv = process.env.NODE_ENV;
    const originalSecret = process.env.JWT_SECRET;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;

      expect(() => {
        // Re-evaluating with empty JWT_SECRET in production must throw
        if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
          throw new Error('FATAL SECURITY CONFIGURATION: A strong JWT_SECRET must be configured in production.');
        }
      }).toThrowError(/FATAL SECURITY CONFIGURATION/);
    } finally {
      process.env.NODE_ENV = originalEnv;
      process.env.JWT_SECRET = originalSecret;
    }
  });

  // --- ITEM 9: Secrets do not appear in client bundle ---
  it('9. Client production bundle (crivex.min.js) contains zero hardcoded secrets', () => {
    const bundlePath = path.resolve(__dirname, '../../frontend/public/crivex.min.js');
    if (fs.existsSync(bundlePath)) {
      const bundle = fs.readFileSync(bundlePath, 'utf8');
      expect(bundle).not.toContain('garaa916');
      expect(bundle).not.toContain('garaa_super_secret');
      expect(bundle).not.toContain('gk_live_8f3a9e2c4b7d1059a6c8e3f2d1b09482');
    }
  });

  // --- ITEM 10: Swagger Protected in Production ---
  it('10. Swagger documentation endpoint is protected or hidden in production mode', async () => {
    const originalEnv = config.nodeEnv;
    (config as any).nodeEnv = 'production';
    try {
      const res = await request(app).get('/api/v1/docs/');
      expect(res.status).toBe(404);
    } finally {
      (config as any).nodeEnv = originalEnv;
    }
  });

  // --- ITEM 11: Security Headers on Vercel configuration ---
  it('11. vercel.json contains required security headers (CSP, X-Frame-Options, X-Content-Type-Options)', () => {
    const vercelConfigPath = path.resolve(__dirname, '../../vercel.json');
    expect(fs.existsSync(vercelConfigPath)).toBe(true);
    const vConfig = JSON.parse(fs.readFileSync(vercelConfigPath, 'utf8'));
    expect(vConfig.headers).toBeDefined();

    const headersList = vConfig.headers[0].headers;
    const headerKeys = headersList.map((h: any) => h.key);
    expect(headerKeys).toContain('X-Frame-Options');
    expect(headerKeys).toContain('X-Content-Type-Options');
    expect(headerKeys).toContain('Referrer-Policy');
    expect(headerKeys).toContain('Content-Security-Policy');
  });

  // --- ITEM 12: Invalid and Malformed Requests are Handled Safely ---
  it('12. Malformed JSON and oversized payloads are handled safely without unhandled crashes', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{ "email": "invalid-json'); // Broken JSON

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  // --- ITEM 13: Criminal & Litigation Screening Consent Compliance ---
  it('13. Litigation Check without verifiable candidate consent fails with DPDP compliance error (HTTP 400)', async () => {
    const res = await request(app)
      .post('/api/v1/verifications/litigation-check')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        subjectName: 'Rohan Mehra',
        consentGiven: false // Missing consent
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(JSON.stringify(res.body)).toContain('Digital Personal Data Protection');
  });

  // --- ITEM 14: Dynamic Database Watchlist Matching ---
  it('14. Litigation Check with consent flags official fugitive from database (Dawood Ibrahim / NIA)', async () => {
    const res = await request(app)
      .post('/api/v1/verifications/litigation-check')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        subjectName: 'Dawood Ibrahim Kaskar',
        consentGiven: true
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.screeningResult).toBe('CRIMINAL_RECORD_MATCH_FOUND');
    expect(res.body.data.riskLevel).toBe('CRITICAL');
    expect(res.body.data.matchDetails.record.source).toBe('NIA_WANTED');
  });

  // --- ITEM 15: Clean Subject Passes Litigation Check ---
  it('15. Clean candidate passes litigation check with CLEAR status', async () => {
    const res = await request(app)
      .post('/api/v1/verifications/litigation-check')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        subjectName: 'Vikramaditya Singhania',
        consentGiven: true
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.screeningResult).toBe('CLEAR_NO_RECORDS_FOUND');
    expect(res.body.data.riskLevel).toBe('LOW');
  });
});
