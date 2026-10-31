-- ============================================================================
-- GARAA Shield — Supabase PostgreSQL Database Schema Migration
-- Migration: 20261031_shield_cybersecurity_schema.sql
-- ============================================================================

-- 1. Shield Security Events
CREATE TABLE IF NOT EXISTS public.shield_security_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
  source TEXT NOT NULL,
  ip TEXT NOT NULL,
  host TEXT NOT NULL,
  user_name TEXT DEFAULT '-',
  message TEXT NOT NULL,
  raw_metadata JSONB DEFAULT '{}'::jsonb,
  is_demo BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shield_events_org ON public.shield_security_events(organization_id);
CREATE INDEX IF NOT EXISTS idx_shield_events_sev ON public.shield_security_events(severity);
CREATE INDEX IF NOT EXISTS idx_shield_events_ip ON public.shield_security_events(ip);
CREATE INDEX IF NOT EXISTS idx_shield_events_host ON public.shield_security_events(host);
CREATE INDEX IF NOT EXISTS idx_shield_events_ts ON public.shield_security_events(timestamp DESC);

ALTER TABLE public.shield_security_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shield_events_select" ON public.shield_security_events FOR SELECT USING (true);
CREATE POLICY "shield_events_insert" ON public.shield_security_events FOR INSERT WITH CHECK (true);
CREATE POLICY "shield_events_update" ON public.shield_security_events FOR UPDATE USING (true);
CREATE POLICY "shield_events_delete" ON public.shield_security_events FOR DELETE USING (true);

-- 2. Shield Incidents
CREATE TABLE IF NOT EXISTS public.shield_incidents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  incident_number TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
  status TEXT DEFAULT 'Open' CHECK (status IN ('Open', 'Investigating', 'Resolved')),
  owner TEXT DEFAULT 'Unassigned',
  root_ip TEXT,
  history JSONB DEFAULT '[]'::jsonb,
  resolution TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shield_inc_org ON public.shield_incidents(organization_id);
CREATE INDEX IF NOT EXISTS idx_shield_inc_status ON public.shield_incidents(status);
CREATE INDEX IF NOT EXISTS idx_shield_inc_sev ON public.shield_incidents(severity);

ALTER TABLE public.shield_incidents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shield_incidents_all" ON public.shield_incidents FOR ALL USING (true);

-- 3. Shield Investigations
CREATE TABLE IF NOT EXISTS public.shield_investigations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  investigation_number TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  status TEXT DEFAULT 'Open' CHECK (status IN ('Open', 'In progress', 'Closed')),
  assigned_to TEXT,
  related_ip TEXT,
  attached_event_ids JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shield_inv_org ON public.shield_investigations(organization_id);
CREATE INDEX IF NOT EXISTS idx_shield_inv_status ON public.shield_investigations(status);

ALTER TABLE public.shield_investigations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shield_investigations_all" ON public.shield_investigations FOR ALL USING (true);

-- 4. Shield Investigation Notes
CREATE TABLE IF NOT EXISTS public.shield_investigation_notes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  investigation_id UUID REFERENCES public.shield_investigations(id) ON DELETE CASCADE NOT NULL,
  author_name TEXT DEFAULT 'Security Analyst',
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shield_notes_inv ON public.shield_investigation_notes(investigation_id);

ALTER TABLE public.shield_investigation_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shield_investigation_notes_all" ON public.shield_investigation_notes FOR ALL USING (true);

-- 5. Shield Threat Indicators
CREATE TABLE IF NOT EXISTS public.shield_threat_indicators (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  value TEXT NOT NULL,
  indicator_type TEXT NOT NULL CHECK (indicator_type IN ('IP', 'Domain', 'File hash')),
  description TEXT NOT NULL,
  severity TEXT DEFAULT 'Medium' CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
  source TEXT DEFAULT 'GARAA Sentinel',
  confidence INTEGER DEFAULT 85,
  status TEXT DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shield_intel_val ON public.shield_threat_indicators(value);
CREATE INDEX IF NOT EXISTS idx_shield_intel_type ON public.shield_threat_indicators(indicator_type);

ALTER TABLE public.shield_threat_indicators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shield_threat_indicators_all" ON public.shield_threat_indicators FOR ALL USING (true);

-- 6. Shield Integrations
CREATE TABLE IF NOT EXISTS public.shield_integrations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  config JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'NOT_CONNECTED',
  last_sync_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE public.shield_integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shield_integrations_all" ON public.shield_integrations FOR ALL USING (true);

-- 7. Shield API Keys
CREATE TABLE IF NOT EXISTS public.shield_api_keys (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT DEFAULT 'Ingestion Key',
  key_prefix TEXT NOT NULL,
  key_hash TEXT UNIQUE NOT NULL,
  scopes TEXT DEFAULT 'ingest:events,read:threats',
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  rate_limit_per_min INTEGER DEFAULT 120,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shield_keys_hash ON public.shield_api_keys(key_hash);

ALTER TABLE public.shield_api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shield_api_keys_all" ON public.shield_api_keys FOR ALL USING (true);

-- 8. Shield Notification Preferences
CREATE TABLE IF NOT EXISTS public.shield_notification_preferences (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  critical_alerts BOOLEAN DEFAULT TRUE,
  daily_summary BOOLEAN DEFAULT TRUE,
  weekly_report BOOLEAN DEFAULT FALSE,
  alert_email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE public.shield_notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shield_notif_pref_all" ON public.shield_notification_preferences FOR ALL USING (true);

-- 9. Shield Reports
CREATE TABLE IF NOT EXISTS public.shield_reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  report_type TEXT NOT NULL,
  date_range TEXT NOT NULL,
  file_format TEXT NOT NULL,
  summary_stats JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE public.shield_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shield_reports_all" ON public.shield_reports FOR ALL USING (true);
