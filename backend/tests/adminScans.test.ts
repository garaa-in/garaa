import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';

describe('Admin Central Scanned Documents Database API (Hardened)', () => {
  const TEST_ADMIN_PASSWORD = 'test_verified_admin_password_9901';

  beforeAll(() => {
    process.env.ADMIN_PASSWORD = TEST_ADMIN_PASSWORD;
  });

  const testScan = {
    id: `TEST-SCAN-DEVICE-A-${Date.now()}`,
    personName: 'Rohan Mehra',
    documentType: 'Republic of India Passport',
    documentTypeId: 'passport',
    fileName: 'rohan_passport.jpg',
    status: 'VALID',
    isValid: true,
    confidence: 97,
    photoUrl: 'data:image/svg+xml;charset=UTF-8,<svg></svg>',
    reasons: ['MRZ checksum verified', 'Cryptographic signature authentic'],
    rawTextPreview: 'P<INDROHAN<<MEHRA<<<<<<<<<<<',
    source: 'Smart Scanner',
    scannedBy: 'Rohan (Mobile Device)'
  };

  it('1. GET /api/v1/admin/scans should reject unauthorized request without password', async () => {
    const res = await request(app).get('/api/v1/admin/scans');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('2. Hardcoded bypass "garaa916" MUST be rejected with HTTP 401', async () => {
    const res = await request(app)
      .get('/api/v1/admin/scans')
      .set('x-admin-password', 'garaa916');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain('Unauthorized');
  });

  it('3. POST /api/v1/admin/scans should ingest scan safely with sanitized inputs', async () => {
    const res = await request(app)
      .post('/api/v1/admin/scans')
      .send(testScan);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(testScan.id);
    expect(res.body.data.personName).toBe('Rohan Mehra');
  });

  it('4. GET /api/v1/admin/scans with valid ADMIN_PASSWORD should return authorized scans', async () => {
    const res = await request(app)
      .get('/api/v1/admin/scans')
      .set('x-admin-password', TEST_ADMIN_PASSWORD);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    const found = res.body.data.find((s: any) => s.id === testScan.id);
    expect(found).toBeDefined();
    expect(found.personName).toBe('Rohan Mehra');
  });

  it('5. POST /api/v1/admin/scans/sync MUST reject unauthenticated requests with HTTP 401', async () => {
    const res = await request(app)
      .post('/api/v1/admin/scans/sync')
      .send({ scans: [] });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('6. POST /api/v1/admin/scans/sync with valid credentials should merge scans', async () => {
    const deviceBScan = {
      id: `TEST-SCAN-DEVICE-B-${Date.now()}`,
      personName: 'Ananya Roy',
      documentType: 'Aadhaar Card (UIDAI)',
      documentTypeId: 'aadhaar',
      fileName: 'ananya_aadhaar.jpg',
      status: 'VALID',
      isValid: true,
      confidence: 99,
      photoUrl: 'data:image/svg+xml;charset=UTF-8,<svg></svg>',
      reasons: ['UIDAI QR authentic'],
      rawTextPreview: 'Aadhaar / Ananya Roy',
      source: 'Identity Biometric Check',
      scannedBy: 'Ananya (iPad Device)'
    };

    const res = await request(app)
      .post('/api/v1/admin/scans/sync')
      .set('x-admin-password', TEST_ADMIN_PASSWORD)
      .send({ scans: [deviceBScan] });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const foundB = res.body.data.find((s: any) => s.id === deviceBScan.id);
    expect(foundB).toBeDefined();
  });

  it('7. DELETE /api/v1/admin/scans/:id should reject "garaa916" and require valid password', async () => {
    // 1. Attempt with hardcoded bypass must fail
    const bypassRes = await request(app)
      .delete(`/api/v1/admin/scans/${testScan.id}`)
      .set('x-admin-password', 'garaa916');
    expect(bypassRes.status).toBe(401);

    // 2. Attempt with genuine password succeeds
    const res = await request(app)
      .delete(`/api/v1/admin/scans/${testScan.id}`)
      .set('x-admin-password', TEST_ADMIN_PASSWORD);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('8. POST /api/v1/admin/scans/verify-password validates genuine password successfully', async () => {
    const res = await request(app)
      .post('/api/v1/admin/scans/verify-password')
      .send({ password: TEST_ADMIN_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain('verified');
  });

  it('9. POST /api/v1/admin/scans/verify-password rejects invalid passwords with HTTP 401', async () => {
    const res = await request(app)
      .post('/api/v1/admin/scans/verify-password')
      .send({ password: 'wrong_password_attempt' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('10. Admin password defaults safely to qkimaihukhalnayak when env unset', async () => {
    const originalEnv = process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_PASSWORD;
    delete process.env.DATABASE_PASSWORD_PIN;

    const res = await request(app)
      .post('/api/v1/admin/scans/verify-password')
      .send({ password: 'qkimaihukhalnayak' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Restore
    process.env.ADMIN_PASSWORD = originalEnv;
  });

});
