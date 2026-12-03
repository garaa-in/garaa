import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { app } from '../src/app';
import { prisma } from '../src/prisma';
import { shieldService } from '../src/modules/shield/shield.service';

describe('GARAA Shield Cybersecurity Platform API Suite', () => {
  beforeAll(async () => {
    // Seed initial baseline data if empty
    await request(app).get('/api/v1/shield/overview');
  });

  it('keeps organization events out of the public sample workspace', async () => {
    const organization = await prisma.organization.create({
      data: { name: 'Shield audit fixture', slug: 'shield-audit-fixture' }
    });

    await shieldService.ingestEvents(organization.id, [{
      type: 'Audit sign-in',
      ip: '192.0.2.21',
      host: 'shield-audit-test'
    }]);

    const scoped = await shieldService.getLogs({ organizationId: organization.id });
    expect(scoped.events.map(event => event.host)).toEqual(['shield-audit-test']);

    const publicLogs = await request(app).get('/api/v1/shield/logs').query({ q: 'shield-audit-test' });
    expect(publicLogs.status).toBe(200);
    expect(publicLogs.body.data.events).toEqual([]);
  });

  it('supports a signed-in organization from ingestion key to incident resolution', async () => {
    const id = randomUUID();
    const registration = await request(app).post('/api/v1/auth/register').send({
      companyName: 'Shield live audit',
      fullName: 'Shield Test Owner',
      email: 'shield-' + id + '@example.com',
      password: randomUUID()
    });
    expect(registration.status).toBe(201);
    const auth = 'Bearer ' + registration.body.data.token;
    const base = '/api/v1/shield/live';

    expect((await request(app).get(base + '/logs')).status).toBe(401);
    const empty = await request(app).get(base + '/logs').set('Authorization', auth);
    expect(empty.body.data.events).toEqual([]);

    const key = await request(app).post(base + '/keys').set('Authorization', auth).send({ name: 'Audit source' });
    expect(key.status).toBe(201);

    const lines = Array.from({ length: 5 }, (_, index) =>
      `sshd[1200]: Failed password for sample-user from 192.0.2.57 port ${50000 + index} ssh2`
    );
    const ingest = await request(app).post(base + '/logs/raw')
      .set('x-api-key', key.body.data.secretKey)
      .send({ rawLogs: lines.join('\n'), host: 'audit-signin', source: 'SSH audit fixture' });
    expect(ingest.status).toBe(201);
    expect(ingest.body.triggeredIncidents).toHaveLength(1);
    expect(ingest.body.ingestedCount).toBe(6);

    const logs = await request(app).get(base + '/logs').set('Authorization', auth);
    expect(logs.status).toBe(200);
    expect(logs.body.data.events.some((event: { type: string }) => event.type === 'Brute force login')).toBe(true);

    const incidentNumber = ingest.body.triggeredIncidents[0].incidentNumber;
    const update = await request(app).patch(base + '/incidents/' + incidentNumber)
      .set('Authorization', auth)
      .send({ status: 'Resolved', note: 'Reviewed the synthetic sign-in events.' });
    expect(update.status).toBe(200);
    expect(update.body.data.status).toBe('Resolved');
  });

  it('1. GET /api/v1/shield/overview returns authentic calculated posture metrics', async () => {
    const res = await request(app).get('/api/v1/shield/overview?range=24');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('postureScore');
    expect(typeof res.body.data.postureScore).toBe('number');
    expect(res.body.data.postureScore).toBeGreaterThanOrEqual(40);
    expect(res.body.data.postureScore).toBeLessThanOrEqual(100);
    expect(res.body.data.totalEvents).toBeGreaterThan(0);
    expect(res.body.data.threatActivity.length).toBe(12);
    expect(res.body.data.threatTypesBreakdown).toHaveProperty('percentages');
    expect(Array.isArray(res.body.data.recentEvents)).toBe(true);
  });

  it('2. POST /api/v1/shield/events ingests security events with normalization and rule triggers', async () => {
    const newEvent = {
      type: 'Privilege escalation',
      sev: 'Critical',
      src: 'EDR',
      ip: '198.51.100.77',
      host: 'sec-core-01',
      user: 'root-agent',
      msg: 'Unauthorized shadow admin group assignment detected'
    };

    const res = await request(app)
      .post('/api/v1/shield/events')
      .send([newEvent]);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.ingestedCount).toBe(1);
    expect(res.body.events[0].eventType).toBe('Privilege escalation');
    expect(res.body.events[0].severity).toBe('Critical');

    // Verify automatic incident creation rule was triggered for critical event
    expect(Array.isArray(res.body.triggeredIncidents)).toBe(true);
    expect(res.body.triggeredIncidents.length).toBeGreaterThan(0);
  });

  it('3. GET /api/v1/shield/logs filters events by keyword and severity', async () => {
    const res = await request(app)
      .get('/api/v1/shield/logs?severity=Critical&limit=10');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.events)).toBe(true);
    for (const ev of res.body.data.events) {
      expect(ev.sev).toBe('Critical');
    }
  });

  it('4. GET /api/v1/shield/reconstruction/:ip links attack kill-chain timeline', async () => {
    const res = await request(app).get('/api/v1/shield/reconstruction/203.0.113.45');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.rootIp).toBe('203.0.113.45');
    expect(Array.isArray(res.body.data.timeline)).toBe(true);
    expect(res.body.data.timeline.length).toBeGreaterThan(0);
    expect(res.body.data.timeline[0]).toHaveProperty('stage');
    expect(res.body.data.timeline[0]).toHaveProperty('why');
    expect(Array.isArray(res.body.data.affectedHosts)).toBe(true);
  });

  it('5. Incident Management lifecycle (GET, POST, PATCH)', async () => {
    // List incidents
    const listRes = await request(app).get('/api/v1/shield/incidents');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.data)).toBe(true);

    // Create custom incident
    const createRes = await request(app)
      .post('/api/v1/shield/incidents')
      .send({
        title: 'Anomalous outbound encrypted channel to unrecognized ASN',
        severity: 'High',
        rootIp: '198.51.100.99',
        owner: 'Analyst Sentinel'
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    const incNumber = createRes.body.data.incidentNumber;

    // Patch status and resolution note
    const patchRes = await request(app)
      .patch(`/api/v1/shield/incidents/${incNumber}`)
      .send({
        status: 'Investigating',
        note: 'Firewall rules updated to isolate gateway host.'
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('Investigating');
  });

  it('6. Investigation lifecycle (GET, POST, notes)', async () => {
    const createRes = await request(app)
      .post('/api/v1/shield/investigations')
      .send({
        title: 'Deep forensic probe into lateral movements from web-01',
        relatedIp: '203.0.113.45',
        eventIds: ['EV-1000', 'EV-1001'],
        initialNote: 'Initiated after multi-stage alert correlation.'
      });
    expect(createRes.status).toBe(201);
    const invNumber = createRes.body.data.investigationNumber;

    // Add note
    const noteRes = await request(app)
      .post(`/api/v1/shield/investigations/${invNumber}/notes`)
      .send({
        content: 'Memory dump from db-02 collected and submitted for sandboxing.'
      });
    expect(noteRes.status).toBe(201);

    // Fetch list and check notes
    const listRes = await request(app).get('/api/v1/shield/investigations');
    expect(listRes.status).toBe(200);
    const matched = listRes.body.data.find((i: any) => i.id === invNumber);
    expect(matched).toBeDefined();
    expect(matched.notes.length).toBeGreaterThanOrEqual(1);
  });

  it('7. GET /api/v1/shield/intel checks indicator and counts internal occurrences', async () => {
    const res = await request(app).get('/api/v1/shield/intel?q=203.0.113.45');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    if (res.body.data.length > 0) {
      expect(res.body.data[0].v).toBe('203.0.113.45');
      expect(typeof res.body.data[0].internalOccurrences).toBe('number');
    }
  });

  it('8. Cryptographic API Key generation and hashed persistence', async () => {
    const genRes = await request(app)
      .post('/api/v1/shield/keys')
      .send({ name: 'Automated EDR Log Forwarder Key' });

    expect(genRes.status).toBe(201);
    expect(genRes.body.success).toBe(true);
    expect(genRes.body.data.secretKey).toMatch(/^gs_live_[a-f0-9]{48}$/);
    const secret = genRes.body.data.secretKey;
    const keyId = genRes.body.data.keyId;

    // Key list should only show prefix, NEVER the secret
    const listRes = await request(app).get('/api/v1/shield/keys');
    expect(listRes.status).toBe(200);
    const found = listRes.body.data.find((k: any) => k.id === keyId);
    expect(found).toBeDefined();
    expect(found).not.toHaveProperty('secretKey');
    expect(found).not.toHaveProperty('keyHash');
    expect(found.prefix).toBeDefined();

    // Ingest event using the newly created API Key via x-api-key header
    const ingestWithKeyRes = await request(app)
      .post('/api/v1/shield/events')
      .set('x-api-key', secret)
      .send([
        {
          type: 'Malware blocked',
          sev: 'High',
          src: 'EDR',
          ip: '198.51.100.88',
          host: 'bastion-node',
          user: 'adm',
          msg: 'Heuristic Trojan dropped into /tmp neutralized'
        }
      ]);
    expect(ingestWithKeyRes.status).toBe(201);

    // Revoke key
    const revokeRes = await request(app).delete(`/api/v1/shield/keys/${keyId}`);
    expect(revokeRes.status).toBe(200);

    // Using revoked key should now fail with 401
    const failRes = await request(app)
      .post('/api/v1/shield/events')
      .set('x-api-key', secret)
      .send([
        {
          type: 'Malware blocked',
          sev: 'High',
          src: 'EDR',
          ip: '198.51.100.88',
          host: 'bastion-node',
          user: 'adm',
          msg: 'Test'
        }
      ]);
    expect(failRes.status).toBe(401);
  });

  it('9. GET /api/v1/shield/reports exports real security summary in JSON and CSV', async () => {
    const jsonRes = await request(app).get('/api/v1/shield/reports?type=Security summary&format=json&range=24');
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.header['content-type']).toContain('application/json');
    expect(jsonRes.body).toHaveProperty('recordCount');

    const csvRes = await request(app).get('/api/v1/shield/reports?type=Security summary&format=csv&range=24');
    expect(csvRes.status).toBe(200);
    expect(csvRes.header['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('severity,type,source,ip,host');
  });
});
