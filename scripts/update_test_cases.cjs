const fs = require('fs');
let s = fs.readFileSync('backend/tests/adminScans.test.ts', 'utf8');

const newTests = `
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
`;

s = s.replace(/  \}\);\r?\n\}\);/, '  });\n' + newTests + '\n});');
fs.writeFileSync('backend/tests/adminScans.test.ts', s, 'utf8');
console.log('Added tests 8, 9, 10 to adminScans.test.ts');
