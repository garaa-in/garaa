export type ShieldSeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type IncidentStatus = 'Open' | 'Investigating' | 'Resolved';
export type InvestigationStatus = 'Open' | 'In progress' | 'Closed';
export type IndicatorType = 'IP' | 'Domain' | 'File hash';

export interface ShieldEventInput {
  type: string;
  sev: ShieldSeverity;
  src?: string;
  ip: string;
  host: string;
  user?: string;
  msg?: string;
  metadata?: Record<string, any>;
  ts?: number | string | Date;
}

export interface SecurityOverviewMetrics {
  postureScore: number;
  totalEvents: number;
  threatsDetected: number;
  criticalAlertsCount: number;
  openIncidentsCount: number;
  resolvedIncidentsCount: number;
  systemHealth: string;
  trends: {
    totalTrendPct: number;
    threatsTrendPct: number;
  };
  threatActivity: number[]; // Time buckets
  timeLabels: string[];
  threatTypesBreakdown: {
    maliciousActivity: number;
    suspiciousLogin: number;
    policyViolation: number;
    percentages: {
      maliciousActivity: number;
      suspiciousLogin: number;
      policyViolation: number;
    };
  };
  criticalAlerts: Array<{
    id: string;
    type: string;
    severity: string;
    ip: string;
    host: string;
    user: string;
    timestamp: string;
    msg: string;
  }>;
  recentEvents: Array<{
    id: string;
    type: string;
    severity: string;
    source: string;
    ip: string;
    host: string;
    user: string;
    timestamp: string;
    msg: string;
  }>;
}

export interface ReconstructedStep {
  id: string;
  timestamp: string;
  stage: string;
  type: string;
  severity: ShieldSeverity;
  source: string;
  ip: string;
  host: string;
  user: string;
  msg: string;
  why: string;
}

export interface ReconstructedTimelineResult {
  rootIp: string;
  totalEvents: number;
  affectedHosts: string[];
  stagesSeen: string[];
  findingsSummary: string;
  timeline: ReconstructedStep[];
}
