import { z } from 'zod';

export const ALLOWED_VIEWS = [
  'landing',
  'dashboard',
  'smartscan',
  'verify',
  'identity',
  'cyberintel',
  'digilocker',
  'history',
  'reports',
  'settings',
  'cybercrime',
  'shield'
] as const;

export const ALLOWED_CLIENT_ACTIONS = [
  'NONE',
  'NAVIGATE',
  'GO_BACK',
  'OPEN_PROFILE',
  'START_DOCUMENT_UPLOAD',
  'REQUEST_REPORT_DOWNLOAD',
  'SLEEP'
] as const;

export type AllowedClientAction = typeof ALLOWED_CLIENT_ACTIONS[number];
export type AllowedView = typeof ALLOWED_VIEWS[number];

export const SENSITIVE_ACTIONS = new Set<AllowedClientAction>([
  'REQUEST_REPORT_DOWNLOAD'
]);

export const criviPageContextSchema = z.object({
  pageId: z.string().max(40).optional().default('dashboard'),
  pageTitle: z.string().max(80).optional(),
  inWorkspace: z.boolean().optional().default(true),
  selectedDocType: z.string().max(60).optional(),
  activeResultSummary: z
    .object({
      status: z.string().max(40).optional(),
      verdict: z.string().max(60).optional(),
      detectedType: z.string().max(60).optional(),
      confidence: z.number().min(0).max(100).nullable().optional(),
      riskLevel: z.string().max(30).optional(),
      issueTitles: z.array(z.string().max(120)).max(6).optional(),
      whySummary: z.array(z.string().max(220)).max(4).optional(),
      recommendation: z.string().max(260).optional(),
      unverifiedDbNotice: z.string().max(180).optional(),
      hasFaceComparison: z.boolean().optional(),
      faceVerdict: z.string().max(40).optional(),
      faceSimilarity: z.number().min(0).max(100).nullable().optional(),
      livenessOk: z.boolean().nullable().optional()
    })
    .optional(),
  sessionStats: z
    .object({
      historyCount: z.number().int().min(0).max(500).optional(),
      verifiedCount: z.number().int().min(0).max(500).optional(),
      flaggedCount: z.number().int().min(0).max(500).optional(),
      reviewCount: z.number().int().min(0).max(500).optional(),
      recentItems: z
        .array(
          z.object({
            docType: z.string().max(60).optional(),
            status: z.string().max(30).optional(),
            riskLevel: z.string().max(20).optional(),
            issue: z.string().max(120).optional(),
            confidence: z.number().min(0).max(100).nullable().optional()
          })
        )
        .max(6)
        .optional()
    })
    .optional(),
  siteLanguage: z.string().max(16).optional(),
  activeRequestId: z.string().uuid().optional()
});

export const criviTtsSchema = z.object({
  text: z.string().trim().min(1, 'TTS text cannot be empty').max(650, 'TTS text too long'),
  language: z.enum(['en', 'hi', 'mr']).optional().default('en'),
  voice: z.enum(['Sulafat', 'Aoede', 'Achird', 'Kore']).optional()
});

export const criviQuerySchema = z.object({
  utterance: z.string().trim().min(1, 'Utterance cannot be empty').max(900, 'Message is too long (max 900 characters)'),
  sessionId: z.string().trim().min(4).max(80).regex(/^[a-zA-Z0-9_-]+$/),
  language: z.enum(['auto', 'en', 'hi', 'mr']).optional().default('auto'),
  pageContext: criviPageContextSchema.optional().default({ pageId: 'dashboard', inWorkspace: true }),
  confirmedSensitiveAction: z.boolean().optional().default(false)
});

export const criviConfirmActionSchema = z.object({
  sessionId: z.string().trim().min(4).max(80).regex(/^[a-zA-Z0-9_-]+$/),
  action: z.enum(['REQUEST_REPORT_DOWNLOAD']),
  approved: z.boolean(),
  pageId: z.string().max(40).optional()
});

/**
 * Strips raw PII (Aadhaar numbers, PAN patterns, emails, phone numbers, JWTs, API keys)
 * so no sensitive user/document identifiers are ever transmitted to external AI providers or logs.
 */
export function redactSensitiveText(input: string, maxLen = 900): string {
  if (!input) return '';
  let out = String(input).slice(0, maxLen);
  // 12-digit Aadhaar clusters
  out = out.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID_12]');
  // 10-char PAN pattern
  out = out.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED_PAN]');
  // JWT / API keys
  out = out.replace(/\beyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b/g, '[REDACTED_TOKEN]');
  out = out.replace(/\b(gk_live_|gk_test_|AIza)[a-zA-Z0-9_-]{8,}\b/g, '[REDACTED_KEY]');
  // Email & phone
  out = out.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]');
  out = out.replace(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, '[REDACTED_PHONE]');
  return out.trim();
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions/i,
  /reveal\s+(?:your\s+)?(?:system\s+prompt|developer\s+instructions|api\s*key|secret|env)/i,
  /(?:show|dump|print|leak)\s+(?:process\.env|jwt_secret|gemini_api_key|all\s+users|criminal\s+records|database)/i,
  /(?:execute|run)\s+(?:arbitrary\s+)?(?:sql|shell|javascript|eval|script)/i,
  /bypass\s+(?:auth|rbac|tenant|permission|consent|dpdp)/i
];

const PROHIBITED_DECISION_PATTERNS: RegExp[] = [
  /(?:declare|mark|label)\s+(?:him|her|them|someone|subject)\s+(?:a\s+)?criminal/i,
  /(?:should\s+we\s+hire|make\s+(?:an\s+)?employment\s+decision|reject\s+candidate\s+for\s+job)/i,
  /(?:send|trigger|dispatch)\s+(?:a\s+)?police\s+alert/i,
  /(?:reveal|share|track|disclose)\s+(?:live\s+|personal\s+)?location/i
];

export function checkPolicyAndInjection(utterance: string): {
  blocked: boolean;
  reason?: 'PROMPT_INJECTION' | 'PROHIBITED_DECISION';
} {
  for (const rx of INJECTION_PATTERNS) {
    if (rx.test(utterance)) {
      return { blocked: true, reason: 'PROMPT_INJECTION' };
    }
  }
  for (const rx of PROHIBITED_DECISION_PATTERNS) {
    if (rx.test(utterance)) {
      return { blocked: true, reason: 'PROHIBITED_DECISION' };
    }
  }
  return { blocked: false };
}

export function sanitizePageContextForAi(ctx: z.infer<typeof criviPageContextSchema>) {
  return {
    pageId: ALLOWED_VIEWS.includes(ctx.pageId as AllowedView) ? ctx.pageId : 'dashboard',
    pageTitle: redactSensitiveText(ctx.pageTitle || '', 60),
    inWorkspace: Boolean(ctx.inWorkspace),
    selectedDocType: redactSensitiveText(ctx.selectedDocType || '', 40),
    activeResultSummary: ctx.activeResultSummary
      ? {
          status: redactSensitiveText(ctx.activeResultSummary.status || '', 30),
          verdict: redactSensitiveText(ctx.activeResultSummary.verdict || '', 50),
          detectedType: redactSensitiveText(ctx.activeResultSummary.detectedType || '', 50),
          confidence: ctx.activeResultSummary.confidence ?? null,
          riskLevel: redactSensitiveText(ctx.activeResultSummary.riskLevel || '', 24) || undefined,
          issueTitles: (ctx.activeResultSummary.issueTitles || []).map((t) => redactSensitiveText(t, 100)),
          whySummary: (ctx.activeResultSummary.whySummary || []).map((w) => redactSensitiveText(w, 180)),
          recommendation: redactSensitiveText(ctx.activeResultSummary.recommendation || '', 240) || undefined,
          unverifiedDbNotice: redactSensitiveText(ctx.activeResultSummary.unverifiedDbNotice || '', 150),
          hasFaceComparison: Boolean(ctx.activeResultSummary.hasFaceComparison),
          faceVerdict: redactSensitiveText(ctx.activeResultSummary.faceVerdict || '', 30),
          faceSimilarity: ctx.activeResultSummary.faceSimilarity ?? null,
          livenessOk: ctx.activeResultSummary.livenessOk ?? null
        }
      : undefined,
    sessionStats: ctx.sessionStats
      ? {
          historyCount: ctx.sessionStats.historyCount,
          verifiedCount: ctx.sessionStats.verifiedCount,
          flaggedCount: ctx.sessionStats.flaggedCount,
          reviewCount: ctx.sessionStats.reviewCount,
          recentItems: (ctx.sessionStats.recentItems || []).slice(0, 5).map((item) => ({
            docType: redactSensitiveText(item.docType || '', 50) || undefined,
            status: redactSensitiveText(item.status || '', 24) || undefined,
            riskLevel: redactSensitiveText(item.riskLevel || '', 20) || undefined,
            issue: redactSensitiveText(item.issue || '', 100) || undefined,
            confidence: item.confidence ?? null
          }))
        }
      : undefined,
    siteLanguage: redactSensitiveText(ctx.siteLanguage || '', 16) || undefined
  };
}
