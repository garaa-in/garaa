import crypto from 'crypto';
import { prisma } from '../../prisma';
import {
  ShieldSeverity,
  ShieldEventInput,
  SecurityOverviewMetrics,
  ReconstructedTimelineResult,
  ReconstructedStep
} from './shield.types';

// Standard ATT&CK Kill-Chain Stage Mapping
const ATTACK_STAGES: Record<string, string> = {
  'Port scan': 'Reconnaissance',
  'Network probe': 'Reconnaissance',
  'Failed login': 'Authentication attempts',
  'Brute force login': 'Authentication attempts',
  'Login success': 'Initial access',
  'Credential dumping': 'Credential access',
  'SMB admin share access': 'Lateral movement',
  'RDP traversal': 'Lateral movement',
  'Privilege escalation': 'Privilege escalation',
  'Process injection': 'Privilege escalation',
  'Malware blocked': 'Execution blocked',
  'Persistence registry write': 'Persistence',
  'Large outbound transfer': 'Possible exfiltration',
  'DNS tunneling': 'Command and control',
  'Policy drift': 'Policy violation'
};

const CATEGORY_MAP: Record<string, 'Malicious Activity' | 'Suspicious Login' | 'Policy Violation'> = {
  'Port scan': 'Malicious Activity',
  'Malware blocked': 'Malicious Activity',
  'Privilege escalation': 'Malicious Activity',
  'Large outbound transfer': 'Malicious Activity',
  'SMB admin share access': 'Malicious Activity',
  'Failed login': 'Suspicious Login',
  'Brute force login': 'Suspicious Login',
  'Login success': 'Suspicious Login',
  'Policy drift': 'Policy Violation',
  'TLS error': 'Policy Violation',
  'Config drift': 'Policy Violation'
};

export class ShieldService {
  /**
   * Seed sample events for the public demonstration workspace
   */
  async ensureBaselineData(organizationId?: string): Promise<void> {
    if (organizationId) return;
    const existingCount = await prisma.shieldSecurityEvent.count({
      where: { organizationId: organizationId ?? null }
    });

    if (existingCount > 0) return;

    const now = Date.now();
    const minute = 60 * 1000;
    const rootIp = '203.0.113.45';

    // Baseline Correlated Attack Chain
    const correlatedChain = [
      { offset: 300, type: 'Port scan', sev: 'Medium', src: 'Firewall', ip: rootIp, host: 'web-01', user: '-', msg: 'Sequential probe of 1,024 TCP ports' },
      { offset: 262, type: 'Failed login', sev: 'Medium', src: 'Auth', ip: rootIp, host: 'web-01', user: 'svc-deploy', msg: '38 failed SSH logins in 6 min' },
      { offset: 251, type: 'Login success', sev: 'High', src: 'Auth', ip: rootIp, host: 'web-01', user: 'svc-deploy', msg: 'Successful login after repeated brute-force attempts' },
      { offset: 205, type: 'SMB admin share access', sev: 'High', src: 'Network', ip: '10.0.4.12', host: 'db-02', user: 'svc-deploy', msg: 'Admin share accessed from compromised host web-01' },
      { offset: 198, type: 'Privilege escalation', sev: 'Critical', src: 'EDR', ip: '10.0.4.12', host: 'db-02', user: 'svc-deploy', msg: 'Unauthorized member added to local administrators group' },
      { offset: 140, type: 'Large outbound transfer', sev: 'Critical', src: 'Firewall', ip: '10.0.4.20', host: 'db-02', user: 'svc-deploy', msg: '2.3 GB exfiltrated to external drop-server' }
    ];

    for (const c of correlatedChain) {
      await prisma.shieldSecurityEvent.create({
        data: {
          organizationId: organizationId || null,
          timestamp: new Date(now - c.offset * minute),
          eventType: c.type,
          severity: c.sev,
          source: c.src,
          ip: c.ip,
          host: c.host,
          user: c.user,
          message: c.msg,
          isDemo: false
        }
      });
    }

    // Baseline Background Events
    const backgroundNoise = [
      { type: 'Malware blocked', sev: 'High', src: 'EDR', ip: '198.51.100.9', host: 'hr-laptop-14', user: 's.lee', msg: 'Trojan.Agent blocked by endpoint engine' },
      { type: 'Config drift', sev: 'Medium', src: 'Cloud', ip: '198.51.100.22', host: 'api-03', user: 'm.ortiz', msg: 'Security group rule modified to allow port 22 globally' },
      { type: 'Failed login', sev: 'Medium', src: 'Auth', ip: '198.51.100.14', host: 'vpn-gw', user: 'a.khan', msg: '5 invalid MFA attempts from unusual geolocation' },
      { type: 'Port scan', sev: 'Low', src: 'Firewall', ip: '198.51.100.33', host: 'web-02', user: '-', msg: 'Shodan scanning probe blocked' },
      { type: 'TLS error', sev: 'Low', src: 'App', ip: '198.51.100.41', host: 'web-01', user: '-', msg: 'Deprecated TLS 1.0 client handshake rejected' }
    ];

    for (let i = 0; i < 20; i++) {
      const item = backgroundNoise[i % backgroundNoise.length];
      const hoursAgo = (i + 1) * 2;
      await prisma.shieldSecurityEvent.create({
        data: {
          organizationId: organizationId || null,
          timestamp: new Date(now - hoursAgo * 3600 * 1000),
          eventType: item.type,
          severity: item.sev,
          source: item.src,
          ip: item.ip,
          host: item.host,
          user: item.user,
          message: item.msg,
          isDemo: false
        }
      });
    }

    // Baseline Incidents
    const existingIncidents = await prisma.shieldIncident.count({
      where: { organizationId: organizationId ?? null }
    });
    if (existingIncidents === 0) {
      await prisma.shieldIncident.createMany({
        data: [
          {
            organizationId: organizationId || null,
            incidentNumber: 'INC-1042',
            title: 'Suspected compromise of svc-deploy and lateral movement',
            severity: 'Critical',
            status: 'Investigating',
            owner: 'Analyst Sentinel',
            rootIp: rootIp,
            history: JSON.stringify(['Opened automatically from correlated kill-chain detection', 'Assigned to Analyst Sentinel']),
            resolution: null
          },
          {
            organizationId: organizationId || null,
            incidentNumber: 'INC-1041',
            title: 'Repeated malware delivery attempts on hr-laptop-14',
            severity: 'High',
            status: 'Open',
            owner: 'Unassigned',
            rootIp: '198.51.100.9',
            history: JSON.stringify(['Opened automatically from EDR alert trigger']),
            resolution: null
          },
          {
            organizationId: organizationId || null,
            incidentNumber: 'INC-1038',
            title: 'Unauthorised cloud firewall rule modification',
            severity: 'Medium',
            status: 'Resolved',
            owner: 'S. Lee',
            rootIp: '198.51.100.22',
            history: JSON.stringify(['Opened by Cloud Trail audit trigger', 'Resolved by S. Lee after reversing rule change']),
            resolution: 'Security group rule reverted and access audited.'
          }
        ]
      });
    }

    // Baseline Threat Indicators
    const existingIntel = await prisma.shieldThreatIndicator.count();
    if (existingIntel === 0) {
      await prisma.shieldThreatIndicator.createMany({
        data: [
          {
            value: '74.220.48.0/24, 74.220.56.0/24',
            indicatorType: 'CIDR Range',
            description: 'Render Cloud Platform Verified Production Egress Subnets (AS397273)',
            severity: 'Low',
            source: 'GARAA Platform Network Infrastructure Whitelist',
            confidence: 100,
            status: 'TRUSTED_INFRASTRUCTURE'
          },
          {
            value: rootIp,
            indicatorType: 'IP',
            description: 'Known scanner pattern and automated brute-force source',
            severity: 'High',
            source: 'GARAA Sentinel Cyber Threat Feeds',
            confidence: 96,
            status: 'CONFIRMED'
          },
          {
            value: '198.51.100.9',
            indicatorType: 'IP',
            description: 'Repeated dropper command & control address',
            severity: 'High',
            source: 'GARAA Sentinel Cyber Threat Feeds',
            confidence: 88,
            status: 'CONFIRMED'
          },
          {
            value: 'update-check.defence-pkg.com',
            indicatorType: 'Domain',
            description: 'Typosquatting malicious update endpoint',
            severity: 'Medium',
            source: 'DNS Threat Intelligence Network',
            confidence: 82,
            status: 'ACTIVE'
          },
          {
            value: 'd41d8cd98f00b204e9800998ecf8427e',
            indicatorType: 'File hash',
            description: 'Zero-length signature evasion test hash',
            severity: 'Low',
            source: 'Malware Integrity Feeds',
            confidence: 70,
            status: 'ACTIVE'
          }
        ]
      });
    }

    // Baseline Integrations
    const existingInteg = await prisma.shieldIntegration.count({
      where: { organizationId: organizationId ?? null }
    });
    if (existingInteg === 0) {
      const defaultCategories = [
        { name: 'Servers', category: 'Linux / Windows agents' },
        { name: 'Applications', category: 'App log forwarder' },
        { name: 'Network devices', category: 'Firewalls, switches (syslog)' },
        { name: 'Cloud services', category: 'AWS / Azure / GCP audit logs' },
        { name: 'Log sources', category: 'Generic HTTPS / syslog endpoint' },
        { name: 'Render Cloud Egress (74.220.48.0/24, 74.220.56.0/24)', category: 'Trusted Cloud Gateway & Supabase DB Bridge', status: 'CONNECTED', config: JSON.stringify({ cidrs: ['74.220.48.0/24', '74.220.56.0/24'], provider: 'Render AS397273', destination: 'aws-0-eu-west-1.pooler.supabase.com:5432', autoSync: true }) }
      ];
      await prisma.shieldIntegration.createMany({
        data: defaultCategories.map(c => ({
          organizationId: organizationId || null,
          name: c.name,
          category: c.category,
          status: 'NOT_CONNECTED'
        }))
      });
    }
  }

  /**
   * Get Real Security Overview Metrics from Database
   */
  async getOverview(organizationId?: string, rangeHours = 24): Promise<SecurityOverviewMetrics> {
    await this.ensureBaselineData(organizationId);

    const sinceDate = new Date(Date.now() - rangeHours * 3600 * 1000);
    const whereOrg = { organizationId: organizationId ?? null };

    const [events, openIncidentsCount, resolvedIncidentsCount] = await Promise.all([
      prisma.shieldSecurityEvent.findMany({
        where: {
          ...whereOrg,
          timestamp: { gte: sinceDate }
        },
        orderBy: { timestamp: 'desc' }
      }),
      prisma.shieldIncident.count({
        where: {
          ...whereOrg,
          status: { in: ['Open', 'Investigating'] }
        }
      }),
      prisma.shieldIncident.count({
        where: {
          ...whereOrg,
          status: 'Resolved'
        }
      })
    ]);

    const totalEvents = events.length;
    const criticalEvents = events.filter(e => e.severity === 'Critical');
    const highEvents = events.filter(e => e.severity === 'High');
    const threatsDetected = criticalEvents.length + highEvents.length;

    // Deterministic Security Posture Score
    const postureScore = Math.max(40, Math.min(100, Math.round(100 - criticalEvents.length * 1.5 - openIncidentsCount * 2)));

    // Categorization Breakdown
    let maliciousCount = 0;
    let loginCount = 0;
    let policyCount = 0;

    for (const e of events) {
      const cat = CATEGORY_MAP[e.eventType] || 'Policy Violation';
      if (cat === 'Malicious Activity') maliciousCount++;
      else if (cat === 'Suspicious Login') loginCount++;
      else policyCount++;
    }

    const denom = Math.max(totalEvents, 1);
    const breakdown = {
      maliciousActivity: maliciousCount,
      suspiciousLogin: loginCount,
      policyViolation: policyCount,
      percentages: {
        maliciousActivity: Math.round((maliciousCount / denom) * 100),
        suspiciousLogin: Math.round((loginCount / denom) * 100),
        policyViolation: Math.round((policyCount / denom) * 100)
      }
    };

    // Time-bucketed activity chart (12 buckets)
    const bucketsCount = 12;
    const bucketDurationMs = (rangeHours * 3600 * 1000) / bucketsCount;
    const threatActivity: number[] = new Array(bucketsCount).fill(0);

    const now = Date.now();
    for (const e of events) {
      const ageMs = now - e.timestamp.getTime();
      const bucketIdx = bucketsCount - 1 - Math.floor(ageMs / bucketDurationMs);
      if (bucketIdx >= 0 && bucketIdx < bucketsCount) {
        threatActivity[bucketIdx]++;
      }
    }

    // Trend calculations comparing first half of window vs second half
    const half = Math.floor(bucketsCount / 2);
    const firstHalfSum = threatActivity.slice(0, half).reduce((a, b) => a + b, 0);
    const secondHalfSum = threatActivity.slice(half).reduce((a, b) => a + b, 0);
    const totalTrendPct = firstHalfSum === 0 ? 0 : Math.round(((secondHalfSum - firstHalfSum) / firstHalfSum) * 100);

    // Labels for the chart
    const timeLabels = [0, 1, 2, 3, 4].map(i => {
      const t = new Date(now - (rangeHours * 3600 * 1000 * (4 - i)) / 4);
      return rangeHours <= 24
        ? t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : t.toLocaleDateString([], { month: 'short', day: 'numeric' });
    });

    const criticalAlerts = criticalEvents.slice(0, 5).map(e => ({
      id: e.id,
      type: e.eventType,
      severity: e.severity,
      ip: e.ip,
      host: e.host,
      user: e.user,
      timestamp: e.timestamp.toISOString(),
      msg: e.message
    }));

    const recentEvents = events.slice(0, 10).map(e => ({
      id: e.id,
      type: e.eventType,
      severity: e.severity,
      source: e.source,
      ip: e.ip,
      host: e.host,
      user: e.user,
      timestamp: e.timestamp.toISOString(),
      msg: e.message
    }));

    return {
      postureScore,
      totalEvents,
      threatsDetected,
      criticalAlertsCount: criticalEvents.length,
      openIncidentsCount,
      resolvedIncidentsCount,
      systemHealth: postureScore >= 80 ? 'Optimal' : postureScore >= 60 ? 'Degraded' : 'Critical Warning',
      trends: {
        totalTrendPct,
        threatsTrendPct: totalTrendPct
      },
      threatActivity,
      timeLabels,
      threatTypesBreakdown: breakdown,
      criticalAlerts,
      recentEvents
    };
  }

  /**
   * Secure Event Ingestion Pipeline with Validation, Normalization & Detection Rules
   */
  async ingestEvents(organizationId: string | undefined, rawEvents: ShieldEventInput[]) {
    if (!Array.isArray(rawEvents) || rawEvents.length === 0) {
      throw new Error('Events must be a non-empty array');
    }

    const insertedEvents = [];
    const triggeredIncidents = [];
    const now = new Date();

    for (let i = 0; i < rawEvents.length; i++) {
      const item = rawEvents[i];

      // Validation
      if (!item.type || typeof item.type !== 'string') {
        throw new Error(`Event at index ${i} is missing valid 'type'`);
      }
      const sev = (item.sev || 'Low') as ShieldSeverity;
      if (!['Low', 'Medium', 'High', 'Critical'].includes(sev)) {
        throw new Error(`Event at index ${i} has invalid severity: ${item.sev}`);
      }
      if (!item.ip || typeof item.ip !== 'string') {
        throw new Error(`Event at index ${i} is missing valid 'ip'`);
      }
      if (!item.host || typeof item.host !== 'string') {
        throw new Error(`Event at index ${i} is missing valid 'host'`);
      }

      // Normalization
      const eventType = item.type.trim();
      const ip = item.ip.trim();
      const host = item.host.trim();
      const user = (item.user || '-').trim();
      const source = (item.src || 'Ingested API').trim();
      const message = (item.msg || `${eventType} observed on ${host}`).trim();
      const timestamp = item.ts ? new Date(item.ts) : now;

      const rawMetadata = item.metadata ? JSON.stringify(item.metadata) : null;

      // Short-window retry detection preserves distinct attempts from the same device.
      const recentDup = await prisma.shieldSecurityEvent.findFirst({
        where: {
          organizationId: organizationId || null,
          eventType,
          ip,
          host,
          user,
          source,
          message,
          rawMetadata,
          timestamp: {
            gte: new Date(timestamp.getTime() - 10000),
            lte: new Date(timestamp.getTime() + 10000)
          }
        }
      });

      if (recentDup) {
        continue; // deduplicated
      }

      const created = await prisma.shieldSecurityEvent.create({
        data: {
          organizationId: organizationId || null,
          timestamp,
          eventType,
          severity: sev,
          source,
          ip,
          host,
          user,
          message,
          rawMetadata,
          isDemo: false
        }
      });
      insertedEvents.push(created);

      // Detection Rule 1: Critical Severity or Large Outbound Transfer -> Auto-create Incident
      if (sev === 'Critical' || eventType.toLowerCase().includes('outbound transfer') || eventType.toLowerCase().includes('privilege escalation')) {
        const incidentCount = await prisma.shieldIncident.count();
        const incNum = `INC-${1050 + incidentCount + 1}`;
        const autoInc = await prisma.shieldIncident.create({
          data: {
            organizationId: organizationId || null,
            incidentNumber: incNum,
            title: `Automated Incident: ${eventType} detected on ${host}`,
            severity: sev,
            status: 'Open',
            owner: 'Unassigned',
            rootIp: ip,
            history: JSON.stringify([
              `Opened automatically by Shield Ingestion Detection Rule on ${now.toISOString()}`,
              `Triggered by event ${created.id}: ${message}`
            ])
          }
        });
        triggeredIncidents.push(autoInc);
      }
    }

    return {
      success: true,
      ingestedCount: insertedEvents.length,
      events: insertedEvents,
      triggeredIncidents
    };
  }

  /**
   * Parse Raw Security Logs (Syslog, Linux Auth, Nginx/Apache Combined, Sudo, JSON)
   * into Normalized Shield Security Events
   */
  parseRawLogs(rawText: string, defaultHost = 'server-01', defaultSource = 'Log Ingestion'): ShieldEventInput[] {
    if (!rawText || typeof rawText !== 'string') return [];
    const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const events: ShieldEventInput[] = [];

    for (const line of lines) {
      // 1. Try JSON parsing
      if (line.startsWith('{') && line.endsWith('}')) {
        try {
          const obj = JSON.parse(line);
          const ip = obj.ip || obj.src_ip || obj.sourceIPAddress || obj.client_ip || obj.source_ip || '127.0.0.1';
          const host = obj.host || obj.hostname || obj.instanceId || defaultHost;
          const user = obj.user || obj.username || obj.userName || obj.actor || '-';
          const msg = obj.message || obj.msg || obj.eventName || obj.summary || line.substring(0, 200);
          const ts = obj.timestamp || obj.eventTime || obj.time || new Date().toISOString();
          let sev: ShieldSeverity = 'Low';
          let type = obj.type || obj.eventType || 'Application Event';

          const lower = line.toLowerCase();
          if (lower.includes('critical') || lower.includes('exploit') || lower.includes('malware') || lower.includes('c2')) {
            sev = 'Critical';
          } else if (lower.includes('root') || lower.includes('admin') || lower.includes('unauthorized') || lower.includes('injection')) {
            sev = 'High';
          } else if (lower.includes('error') || lower.includes('denied') || lower.includes('failed') || lower.includes('block')) {
            sev = 'Medium';
          }

          events.push({
            type,
            sev,
            src: obj.source || obj.eventSource || defaultSource,
            ip,
            host,
            user,
            msg,
            ts,
            metadata: { raw: line, parsed: obj }
          });
          continue;
        } catch {
          // Fall through to regex
        }
      }

      // 2. Syslog / Linux Auth Log (/var/log/auth.log)
      const sshFailMatch = line.match(/(?:([A-Za-z]{3}\s+\d+\s+[\d:]+)\s+)?([^\s:]+)?\s*sshd\[\d+\]:\s*Failed password for (?:invalid user\s+)?(\S+)\s+from\s+(\d+\.\d+\.\d+\.\d+)\s+port\s+(\d+)/i);
      if (sshFailMatch) {
        const [, tsStr, host, user, ip, port] = sshFailMatch;
        events.push({
          type: 'Failed login',
          sev: 'Medium',
          src: 'SSH Auth (/var/log/auth.log)',
          ip,
          host: host || defaultHost,
          user: user || 'root',
          msg: `Failed SSH authentication for ${user} from ${ip}:${port}`,
          ts: tsStr ? new Date(`${tsStr} ${new Date().getFullYear()}`).toISOString() : new Date().toISOString(),
          metadata: { raw: line, protocol: 'SSH2', port: parseInt(port, 10) }
        });
        continue;
      }

      const sshSuccessMatch = line.match(/(?:([A-Za-z]{3}\s+\d+\s+[\d:]+)\s+)?([^\s:]+)?\s*sshd\[\d+\]:\s*Accepted\s+(?:password|publickey)\s+for\s+(\S+)\s+from\s+(\d+\.\d+\.\d+\.\d+)\s+port\s+(\d+)/i);
      if (sshSuccessMatch) {
        const [, tsStr, host, user, ip, port] = sshSuccessMatch;
        events.push({
          type: 'Login success',
          sev: 'Low',
          src: 'SSH Auth (/var/log/auth.log)',
          ip,
          host: host || defaultHost,
          user: user || 'svc-deploy',
          msg: `Accepted SSH login for ${user} from ${ip}:${port}`,
          ts: tsStr ? new Date(`${tsStr} ${new Date().getFullYear()}`).toISOString() : new Date().toISOString(),
          metadata: { raw: line, protocol: 'SSH2', port: parseInt(port, 10) }
        });
        continue;
      }

      const sudoMatch = line.match(/(?:([A-Za-z]{3}\s+\d+\s+[\d:]+)\s+)?([^\s:]+)?\s*sudo:\s*(\S+)\s*:\s*TTY=[^;]*;\s*PWD=[^;]*;\s*USER=(\S+)\s*;\s*COMMAND=(.*)/i);
      if (sudoMatch) {
        const [, tsStr, host, caller, targetUser, command] = sudoMatch;
        const isHighSev = targetUser.toLowerCase() === 'root' || command.includes('/bin/bash') || command.includes('/bin/sh') || command.includes('chmod');
        events.push({
          type: 'Privilege escalation',
          sev: isHighSev ? 'Critical' : 'High',
          src: 'Linux Sudo Audit',
          ip: '127.0.0.1',
          host: host || defaultHost,
          user: caller,
          msg: `User '${caller}' elevated privileges to '${targetUser}' executing: ${command.trim()}`,
          ts: tsStr ? new Date(`${tsStr} ${new Date().getFullYear()}`).toISOString() : new Date().toISOString(),
          metadata: { raw: line, caller, targetUser, command: command.trim() }
        });
        continue;
      }

      // 3. Web Access Logs (Nginx / Apache Combined / Common Log Format)
      const webMatch = line.match(/^(\d+\.\d+\.\d+\.\d+)\s+\S+\s+(\S+)\s+\[([^\]]+)\]\s+"([A-Z]+)\s+([^\s"]+)(?:\s+HTTP\/[\d.]+)"\s+(\d{3})\s+(\d+|-)(?:\s+"([^"]*)"\s+"([^"]*)")?/i);
      if (webMatch) {
        const [, ip, rawUser, tsStr, method, uri, statusCode, bytes, referer, userAgent] = webMatch;
        let decodedUri = uri;
        try { decodedUri = decodeURIComponent(uri.replace(/\+/g, ' ')); } catch {}
        const user = rawUser !== '-' ? rawUser : '-';

        let sev: ShieldSeverity = 'Low';
        let type = 'HTTP Request';
        let msg = `${method} ${uri} (${statusCode})`;

        const sqliPattern = /(UNION\s+SELECT|'(\s*OR\s*|\s*AND\s*)'1'='1|--|INFORMATION_SCHEMA|SLEEP\s*\(|BENCHMARK\s*\(|DROP\s+TABLE|INSERT\s+INTO)/i;
        const xssPattern = /(<script|%3Cscript|javascript:|onerror=|onload=|alert\s*\(|document\.cookie)/i;
        const traversalPattern = /(\.\.[\/\\]|\/etc\/passwd|\/etc\/shadow|win\.ini|boot\.ini)/i;
        const scannerPattern = /(sqlmap|nikto|nmap|masscan|dirbuster|acunetix|gobuster)/i;

        if (sqliPattern.test(decodedUri) || sqliPattern.test(uri)) {
          type = 'SQL injection attempt';
          sev = 'Critical';
          msg = `SQL Injection signature detected in ${method} URI: ${decodedUri.substring(0, 100)}`;
        } else if (traversalPattern.test(decodedUri) || traversalPattern.test(uri)) {
          type = 'Directory traversal';
          sev = 'High';
          msg = `Path traversal signature detected in ${method} URI: ${decodedUri.substring(0, 100)}`;
        } else if (xssPattern.test(decodedUri) || xssPattern.test(uri)) {
          type = 'Cross-site scripting (XSS)';
          sev = 'High';
          msg = `XSS payload detected in ${method} URI: ${decodedUri.substring(0, 100)}`;
        } else if (userAgent && scannerPattern.test(userAgent)) {
          type = 'Network probe';
          sev = 'Medium';
          msg = `Automated vulnerability scanner identified: ${userAgent}`;
        } else if (parseInt(statusCode, 10) >= 500) {
          type = 'Application error';
          sev = 'Medium';
          msg = `Server HTTP ${statusCode} Internal Error for ${method} ${uri}`;
        } else if (parseInt(statusCode, 10) === 401 || parseInt(statusCode, 10) === 403) {
          type = 'Policy drift';
          sev = 'Low';
          msg = `Access Denied (${statusCode}) on ${uri}`;
        }

        events.push({
          type,
          sev,
          src: 'Web Server (Nginx/Apache)',
          ip,
          host: defaultHost,
          user,
          msg,
          ts: tsStr ? new Date(tsStr.replace(':', ' ')).toISOString() : new Date().toISOString(),
          metadata: { raw: line, method, uri, statusCode: parseInt(statusCode, 10), userAgent }
        });
        continue;
      }

      // 4. Generic Fallback Parser
      const ipMatch = line.match(/\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/);
      const ip = ipMatch ? ipMatch[1] : '127.0.0.1';
      let sev: ShieldSeverity = 'Low';
      let type = 'Security Log';
      const lower = line.toLowerCase();

      if (lower.includes('critical') || lower.includes('exploit') || lower.includes('malware') || lower.includes('breach')) {
        sev = 'Critical';
        type = 'Malicious Activity';
      } else if (lower.includes('warning') || lower.includes('unauthorized') || lower.includes('denied') || lower.includes('violation')) {
        sev = 'High';
        type = 'Policy Violation';
      } else if (lower.includes('failed') || lower.includes('invalid') || lower.includes('probe') || lower.includes('scan')) {
        sev = 'Medium';
        type = 'Suspicious Login';
      }

      events.push({
        type,
        sev,
        src: defaultSource,
        ip,
        host: defaultHost,
        user: '-',
        msg: line.substring(0, 200),
        ts: new Date().toISOString(),
        metadata: { raw: line }
      });
    }

    // 5. Correlation & Brute-Force Aggregation
    const failedIps: Record<string, number> = {};
    for (const ev of events) {
      if (ev.type === 'Failed login') {
        failedIps[ev.ip] = (failedIps[ev.ip] || 0) + 1;
      }
    }

    for (const [ip, count] of Object.entries(failedIps)) {
      if (count >= 3) {
        events.unshift({
          type: 'Brute force login',
          sev: count >= 5 ? 'Critical' : 'High',
          src: 'GARAA Correlation Engine',
          ip,
          host: defaultHost,
          user: 'Multiple',
          msg: `Correlated ${count} consecutive failed login attempts originating from source IP ${ip}`,
          ts: new Date().toISOString(),
          metadata: { correlatedCount: count, rootIp: ip }
        });
      }
    }

    return events;
  }

  /**
   * Ingest and Analyze Raw Unstructured Logs
   */
  async ingestRawLogs(organizationId: string | undefined, rawLogs: string, defaultHost = 'server-01', defaultSource = 'Raw Log Ingestion') {
    const events = this.parseRawLogs(rawLogs, defaultHost, defaultSource);
    if (!events.length) {
      throw new Error('No valid security events could be parsed from the provided log content.');
    }
    return this.ingestEvents(organizationId, events);
  }

  /**
   * Searchable Security Logs with Filters, Date-Range, and Sorting
   */
  async getLogs(params: {
    organizationId?: string;
    query?: string;
    severity?: string;
    source?: string;
    rangeHours?: number;
    limit?: number;
    offset?: number;
  }) {
    const { organizationId, query, severity, source, rangeHours = 24, limit = 100, offset = 0 } = params;
    await this.ensureBaselineData(organizationId);

    const sinceDate = new Date(Date.now() - rangeHours * 3600 * 1000);
    const where: any = {
      timestamp: { gte: sinceDate }
    };

    where.organizationId = organizationId ?? null;
    if (severity) where.severity = severity;
    if (source) where.source = source;

    if (query && query.trim()) {
      const q = query.trim();
      where.OR = [
        { eventType: { contains: q } },
        { ip: { contains: q } },
        { host: { contains: q } },
        { user: { contains: q } },
        { message: { contains: q } }
      ];
    }

    const [events, total] = await Promise.all([
      prisma.shieldSecurityEvent.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        take: Math.min(limit, 200),
        skip: offset
      }),
      prisma.shieldSecurityEvent.count({ where })
    ]);

    return {
      total,
      limit,
      offset,
      events: events.map(e => ({
        id: e.id,
        ts: e.timestamp.getTime(),
        timestamp: e.timestamp.toISOString(),
        type: e.eventType,
        sev: e.severity,
        src: e.source,
        ip: e.ip,
        host: e.host,
        user: e.user,
        msg: e.message
      }))
    };
  }

  /**
   * Reconstruct Suspicious Activity Across Timeline from Root IP
   */
  async reconstructTimeline(organizationId?: string, rootIp = '203.0.113.45'): Promise<ReconstructedTimelineResult> {
    await this.ensureBaselineData(organizationId);

    const allEvents = await prisma.shieldSecurityEvent.findMany({
      where: { organizationId: organizationId ?? null },
      orderBy: { timestamp: 'asc' }
    });

    const seedEvents = allEvents.filter(e => e.ip === rootIp);
    if (seedEvents.length === 0) {
      return {
        rootIp,
        totalEvents: 0,
        affectedHosts: [],
        stagesSeen: [],
        findingsSummary: 'No security events found matching this source IP in the repository.',
        timeline: []
      };
    }

    const t0 = seedEvents[0].timestamp.getTime();
    const associatedUsers = new Set(seedEvents.map(e => e.user).filter(u => u && u !== '-'));
    const affectedHosts = new Set(seedEvents.map(e => e.host));

    const timeline: ReconstructedStep[] = [];
    const stagesSeen = new Set<string>();

    for (const e of allEvents) {
      if (e.timestamp.getTime() < t0) continue;

      const why: string[] = [];
      if (e.ip === rootIp) {
        why.push('same source IP');
      } else if (e.severity !== 'Low') {
        if (e.user && associatedUsers.has(e.user)) {
          why.push(`same account ${e.user}`);
        }
        if (e.host && affectedHosts.has(e.host)) {
          why.push(`host ${e.host} previously touched`);
        }
      }

      if (why.length > 0) {
        affectedHosts.add(e.host);
        if (e.user && e.user !== '-') associatedUsers.add(e.user);

        const stage = ATTACK_STAGES[e.eventType] || 'Observed Activity';
        stagesSeen.add(stage);

        timeline.push({
          id: e.id,
          timestamp: e.timestamp.toISOString(),
          stage,
          type: e.eventType,
          severity: e.severity as ShieldSeverity,
          source: e.source,
          ip: e.ip,
          host: e.host,
          user: e.user,
          msg: e.message,
          why: why.join(', ')
        });
      }
    }

    const hostList = Array.from(affectedHosts);
    const stageList = Array.from(stagesSeen);
    const hasLateral = stageList.includes('Lateral movement');

    const findingsSummary = `${timeline.length} correlated events identified across ${hostList.length} systems (${hostList.join(', ')}). Stages detected: ${stageList.join(' → ')}. ${hasLateral ? 'Lateral traversal between systems confirms initial perimeter breach spread to internal assets.' : 'Activity appears confined to primary perimeter host.'}`;

    return {
      rootIp,
      totalEvents: timeline.length,
      affectedHosts: hostList,
      stagesSeen: stageList,
      findingsSummary,
      timeline
    };
  }

  /**
   * Incidents Management
   */
  async getIncidents(organizationId?: string) {
    await this.ensureBaselineData(organizationId);
    const incidents = await prisma.shieldIncident.findMany({
      where: { organizationId: organizationId ?? null },
      orderBy: { createdAt: 'desc' }
    });

    return incidents.map(i => ({
      id: i.incidentNumber,
      dbId: i.id,
      title: i.title,
      sev: i.severity,
      status: i.status,
      owner: i.owner,
      ip: i.rootIp,
      hist: JSON.parse(i.history || '[]'),
      createdAt: i.createdAt.toISOString()
    }));
  }

  async createIncident(organizationId: string | undefined, data: { title: string; severity: ShieldSeverity; rootIp?: string; owner?: string }) {
    const count = await prisma.shieldIncident.count();
    const incidentNumber = `INC-${1050 + count + 1}`;
    const inc = await prisma.shieldIncident.create({
      data: {
        organizationId: organizationId || null,
        incidentNumber,
        title: data.title,
        severity: data.severity,
        status: 'Open',
        owner: data.owner || 'Unassigned',
        rootIp: data.rootIp || null,
        history: JSON.stringify([`Manually created incident on ${new Date().toISOString()}`])
      }
    });
    return inc;
  }

  async updateIncident(organizationId: string | undefined, incidentNumber: string, data: { status?: string; owner?: string; resolution?: string; note?: string }) {
    const inc = await prisma.shieldIncident.findUnique({
      where: { incidentNumber, organizationId: organizationId ?? null }
    });
    if (!inc) throw new Error('Incident not found');

    const history: string[] = JSON.parse(inc.history || '[]');
    if (data.status && data.status !== inc.status) {
      history.push(`Status changed from ${inc.status} to ${data.status} by Analyst on ${new Date().toISOString()}`);
    }
    if (data.owner && data.owner !== inc.owner) {
      history.push(`Reassigned from ${inc.owner} to ${data.owner} on ${new Date().toISOString()}`);
    }
    if (data.note) {
      history.push(`Note added: ${data.note}`);
    }

    const updated = await prisma.shieldIncident.update({
      where: { incidentNumber, organizationId: organizationId ?? null },
      data: {
        status: data.status || inc.status,
        owner: data.owner || inc.owner,
        resolution: data.resolution || inc.resolution,
        history: JSON.stringify(history)
      }
    });
    return updated;
  }

  /**
   * Investigations Management
   */
  async getInvestigations(organizationId?: string) {
    await this.ensureBaselineData(organizationId);
    const invs = await prisma.shieldInvestigation.findMany({
      where: { organizationId: organizationId ?? null },
      include: { notes: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'desc' }
    });

    return invs.map(i => ({
      id: i.investigationNumber,
      dbId: i.id,
      title: i.title,
      status: i.status,
      assignedTo: i.assignedTo,
      ip: i.relatedIp,
      ev: JSON.parse(i.attachedEventIds || '[]'),
      notes: i.notes.map(n => n.content),
      createdAt: i.createdAt.toISOString()
    }));
  }

  async createInvestigation(organizationId: string | undefined, data: { title: string; relatedIp?: string; eventIds?: string[]; initialNote?: string }) {
    const count = await prisma.shieldInvestigation.count();
    const invNumber = `INV-${100 + count + 1}`;
    const inv = await prisma.shieldInvestigation.create({
      data: {
        organizationId: organizationId || null,
        investigationNumber: invNumber,
        title: data.title,
        status: 'Open',
        relatedIp: data.relatedIp || null,
        attachedEventIds: JSON.stringify(data.eventIds || []),
        notes: data.initialNote
          ? {
              create: {
                content: data.initialNote,
                authorName: 'Security Lead'
              }
            }
          : undefined
      },
      include: { notes: true }
    });
    return inv;
  }

  async addInvestigationNote(organizationId: string | undefined, invNumber: string, content: string, authorName = 'Security Analyst') {
    const inv = await prisma.shieldInvestigation.findUnique({
      where: { investigationNumber: invNumber, organizationId: organizationId ?? null }
    });
    if (!inv) throw new Error('Investigation not found');

    const note = await prisma.shieldInvestigationNote.create({
      data: {
        investigationId: inv.id,
        content,
        authorName
      }
    });
    return note;
  }

  async updateInvestigationStatus(organizationId: string | undefined, invNumber: string, status: string) {
    const inv = await prisma.shieldInvestigation.update({
      where: { investigationNumber: invNumber, organizationId: organizationId ?? null },
      data: { status }
    });
    return inv;
  }

  /**
   * Threat Intelligence Indicators
   */
  async getThreatIntel(organizationId?: string, query?: string) {
    await this.ensureBaselineData(organizationId);
    const where: any = {};
    if (query && query.trim()) {
      const q = query.trim();
      where.OR = [
        { value: { contains: q } },
        { description: { contains: q } }
      ];
    }

    const indicators = await prisma.shieldThreatIndicator.findMany({
      where,
      orderBy: { createdAt: 'desc' }
    });

    // Cross-reference with internal events
    const results = await Promise.all(
      indicators.map(async ind => {
        const internalOccurrences = await prisma.shieldSecurityEvent.count({
          where: {
            organizationId: organizationId ?? null,
            OR: [
              { ip: ind.value },
              { message: { contains: ind.value } }
            ]
          }
        });
        return {
          id: ind.id,
          v: ind.value,
          t: ind.indicatorType,
          d: ind.description,
          s: ind.severity,
          source: ind.source,
          confidence: ind.confidence,
          status: ind.status,
          internalOccurrences
        };
      })
    );

    return results;
  }

  /**
   * Integrations Management
   */
  async getIntegrations(organizationId?: string) {
    await this.ensureBaselineData(organizationId);
    const list = await prisma.shieldIntegration.findMany({
      where: { organizationId: organizationId ?? null },
      orderBy: { name: 'asc' }
    });
    return list;
  }

  async updateIntegration(organizationId: string | undefined, name: string, status: string, config?: Record<string, any>) {
    const existing = await prisma.shieldIntegration.findFirst({
      where: {
        organizationId: organizationId || null,
        name
      }
    });

    if (existing) {
      return await prisma.shieldIntegration.update({
        where: { id: existing.id },
        data: {
          status,
          config: config ? JSON.stringify(config) : existing.config,
          lastSyncAt: new Date()
        }
      });
    }

    return await prisma.shieldIntegration.create({
      data: {
        organizationId: organizationId || null,
        name,
        category: 'Custom Source',
        status,
        config: config ? JSON.stringify(config) : null,
        lastSyncAt: new Date()
      }
    });
  }

  /**
   * Real Cryptographic API Key Management
   */
  async getApiKeys(organizationId?: string) {
    const keys = await prisma.shieldApiKey.findMany({
      where: { organizationId: organizationId ?? null },
      orderBy: { createdAt: 'desc' }
    });
    return keys.map(k => ({
      id: k.id,
      name: k.name,
      prefix: k.keyPrefix,
      scopes: k.scopes,
      lastUsedAt: k.lastUsedAt,
      revokedAt: k.revokedAt,
      createdAt: k.createdAt
    }));
  }

  async generateApiKey(organizationId?: string, name = 'Production Ingestion Key') {
    const rawSecret = `gs_live_${crypto.randomBytes(24).toString('hex')}`;
    const keyPrefix = rawSecret.slice(0, 16) + '...';
    const keyHash = crypto.createHash('sha256').update(rawSecret).digest('hex');

    const record = await prisma.shieldApiKey.create({
      data: {
        organizationId: organizationId || null,
        name,
        keyPrefix,
        keyHash,
        scopes: 'ingest:events,read:threats'
      }
    });

    return {
      keyId: record.id,
      name: record.name,
      keyPrefix: record.keyPrefix,
      // Secret is presented exactly once to the client
      secretKey: rawSecret,
      createdAt: record.createdAt
    };
  }

  async revokeApiKey(organizationId: string | undefined, keyId: string) {
    return await prisma.shieldApiKey.update({
      where: { id: keyId, organizationId: organizationId ?? null },
      data: { revokedAt: new Date() }
    });
  }

  /**
   * Reports Generation (Real Stored Security Data Export)
   */
  async generateReport(organizationId: string | undefined, reportType: string, rangeHours = 24, format: 'json' | 'csv' = 'json') {
    const sinceDate = new Date(Date.now() - rangeHours * 3600 * 1000);
    const events = await prisma.shieldSecurityEvent.findMany({
      where: {
        organizationId: organizationId ?? null,
        timestamp: { gte: sinceDate }
      },
      orderBy: { timestamp: 'desc' }
    });

    const rows = events.map(e => ({
      id: e.id,
      time: e.timestamp.toISOString(),
      severity: e.severity,
      type: e.eventType,
      source: e.source,
      ip: e.ip,
      host: e.host,
      user: e.user,
      message: e.message
    }));

    if (format === 'csv') {
      const header = 'id,time,severity,type,source,ip,host,user,message\n';
      const body = rows
        .map(r => [r.id, r.time, r.severity, r.type, r.source, r.ip, r.host, r.user, r.message].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
        .join('\n');
      return {
        contentType: 'text/csv',
        filename: `garaa-shield-${reportType.toLowerCase().replace(/ /g, '-')}.csv`,
        content: header + body
      };
    }

    return {
      contentType: 'application/json',
      filename: `garaa-shield-${reportType.toLowerCase().replace(/ /g, '-')}.json`,
      content: JSON.stringify(
        {
          report: reportType,
          rangeHours,
          generatedAt: new Date().toISOString(),
          recordCount: rows.length,
          events: rows
        },
        null,
        2
      )
    };
  }
}

export const shieldService = new ShieldService();
