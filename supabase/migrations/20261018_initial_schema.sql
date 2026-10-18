-- ============================================================================
-- GARAA — Supabase PostgreSQL Database Schema Migration
-- Migration: 20261018_initial_schema.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- A. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  display_name TEXT,
  organization_name TEXT DEFAULT 'Default Organization',
  role TEXT DEFAULT 'analyst' CHECK (role IN ('admin', 'analyst', 'auditor', 'viewer')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_select_auth" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_update_auth" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_insert_auth" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_select_anon" ON public.profiles FOR SELECT TO anon USING (true);
CREATE POLICY "profiles_insert_anon" ON public.profiles FOR INSERT TO anon WITH CHECK (true);

-- B. DOCUMENT_RECORDS TABLE
CREATE TABLE IF NOT EXISTS public.document_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  credential_id TEXT UNIQUE NOT NULL,
  case_id TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  organization_id TEXT DEFAULT 'default-org',
  organization_name TEXT DEFAULT 'Default Organization',
  document_category TEXT NOT NULL,
  document_type TEXT NOT NULL,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('VERIFIED', 'FAILED', 'NEEDS_REVIEW')),
  risk_level TEXT DEFAULT 'LOW' CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  risk_score NUMERIC DEFAULT 0,
  confidence NUMERIC DEFAULT 0,
  subject_name TEXT,
  doc_identifier_hash TEXT,
  headline TEXT,
  source_name TEXT,
  extracted_fields JSONB DEFAULT '{}'::jsonb,
  issues JSONB DEFAULT '[]'::jsonb,
  why JSONB DEFAULT '[]'::jsonb,
  risk_reasons JSONB DEFAULT '[]'::jsonb,
  recommendation TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  is_revoked BOOLEAN DEFAULT FALSE,
  revocation_timestamp TIMESTAMPTZ,
  revocation_reason TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_doc_records_credential_id ON public.document_records(credential_id);
CREATE INDEX IF NOT EXISTS idx_doc_records_case_id ON public.document_records(case_id);
CREATE INDEX IF NOT EXISTS idx_doc_records_user_id ON public.document_records(user_id);
CREATE INDEX IF NOT EXISTS idx_doc_records_org_id ON public.document_records(organization_id);
CREATE INDEX IF NOT EXISTS idx_doc_records_doc_hash ON public.document_records(doc_identifier_hash);
CREATE INDEX IF NOT EXISTS idx_doc_records_created_at ON public.document_records(created_at DESC);

ALTER TABLE public.document_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "doc_records_select_auth" ON public.document_records FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR organization_id = (SELECT organization_name FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "doc_records_insert_auth" ON public.document_records FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "doc_records_update_auth" ON public.document_records FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR organization_id = (SELECT organization_name FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "doc_records_select_anon" ON public.document_records FOR SELECT TO anon USING (true);
CREATE POLICY "doc_records_insert_anon" ON public.document_records FOR INSERT TO anon WITH CHECK (true);

-- C. VERIFICATION_RESULTS TABLE
CREATE TABLE IF NOT EXISTS public.verification_results (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  record_id UUID REFERENCES public.document_records(id) ON DELETE CASCADE,
  case_id TEXT NOT NULL,
  credential_id TEXT NOT NULL,
  ocr_status TEXT DEFAULT 'COMPLETED',
  document_classification TEXT NOT NULL,
  layout_validation TEXT NOT NULL,
  tampering_findings JSONB DEFAULT '{}'::jsonb,
  field_validation JSONB DEFAULT '{}'::jsonb,
  external_verification TEXT DEFAULT 'LOCAL_DATABASE_MATCH',
  uncertain_fields JSONB DEFAULT '[]'::jsonb,
  failure_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.verification_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ver_results_select_auth" ON public.verification_results FOR SELECT TO authenticated USING (true);
CREATE POLICY "ver_results_insert_auth" ON public.verification_results FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "ver_results_select_anon" ON public.verification_results FOR SELECT TO anon USING (true);
CREATE POLICY "ver_results_insert_anon" ON public.verification_results FOR INSERT TO anon WITH CHECK (true);

-- D. DOCUMENT_FILES TABLE
CREATE TABLE IF NOT EXISTS public.document_files (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  record_id UUID REFERENCES public.document_records(id) ON DELETE CASCADE,
  case_id TEXT,
  credential_id TEXT,
  storage_path TEXT NOT NULL,
  file_type TEXT,
  file_size INTEGER,
  file_designation TEXT DEFAULT 'enhanced' CHECK (file_designation IN ('original', 'enhanced', 'crop', 'report_pdf')),
  retention_status TEXT DEFAULT 'active' CHECK (retention_status IN ('active', 'scheduled_delete', 'deleted')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.document_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "doc_files_select_auth" ON public.document_files FOR SELECT TO authenticated USING (true);
CREATE POLICY "doc_files_insert_auth" ON public.document_files FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "doc_files_select_anon" ON public.document_files FOR SELECT TO anon USING (true);
CREATE POLICY "doc_files_insert_anon" ON public.document_files FOR INSERT TO anon WITH CHECK (true);

-- E. AUDIT_LOGS TABLE
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  record_id UUID REFERENCES public.document_records(id) ON DELETE SET NULL,
  case_id TEXT,
  credential_id TEXT,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit_select_auth" ON public.audit_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "audit_insert_auth" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "audit_select_anon" ON public.audit_logs FOR SELECT TO anon USING (true);
CREATE POLICY "audit_insert_anon" ON public.audit_logs FOR INSERT TO anon WITH CHECK (true);

-- F. CREDENTIAL_EVENTS TABLE
CREATE TABLE IF NOT EXISTS public.credential_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  credential_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('issued', 'viewed', 'exported_pdf', 'renewed', 'revoked')),
  actor TEXT DEFAULT 'SYSTEM',
  reason TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.credential_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cred_events_select_auth" ON public.credential_events FOR SELECT TO authenticated USING (true);
CREATE POLICY "cred_events_insert_auth" ON public.credential_events FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "cred_events_select_anon" ON public.credential_events FOR SELECT TO anon USING (true);
CREATE POLICY "cred_events_insert_anon" ON public.credential_events FOR INSERT TO anon WITH CHECK (true);

-- Unique Credential ID generator function
CREATE OR REPLACE FUNCTION public.generate_credential_id()
RETURNS TEXT AS $$
DECLARE
  v_id TEXT;
  v_exists BOOLEAN;
BEGIN
  LOOP
    v_id := 'GAR-' || 
            UPPER(SUBSTRING(MD5(gen_random_bytes(8)::TEXT), 1, 4)) || '-' ||
            UPPER(SUBSTRING(MD5(gen_random_bytes(8)::TEXT), 5, 4)) || '-' ||
            UPPER(SUBSTRING(MD5(gen_random_bytes(8)::TEXT), 9, 4));
    
    SELECT EXISTS (SELECT 1 FROM public.document_records WHERE credential_id = v_id) INTO v_exists;
    IF NOT v_exists THEN
      RETURN v_id;
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql VOLATILE;
