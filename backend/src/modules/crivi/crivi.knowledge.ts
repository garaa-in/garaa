/**
 * Curated Crivex Verification, Workflow, Privacy, and General Legal Reference Base.
 * Strictly factual: distinguishes local layout verification vs authoritative checks,
 * suspicious findings vs confirmed fraud, and general legal information vs legal advice.
 */

export interface CrivexPageKnowledge {
  id: string;
  label: string;
  summary: string;
  availableActions: string[];
}

export const CRIVEX_PAGE_KNOWLEDGE: Record<string, CrivexPageKnowledge> = {
  landing: {
    id: 'landing',
    label: 'Crivex Home',
    summary: 'Overview of Crivex AI document verification, face matching, fraud detection, and cyber intelligence tools.',
    availableActions: ['Start verification workspace', 'Open Dashboard', 'Launch Shield']
  },
  dashboard: {
    id: 'dashboard',
    label: 'Dashboard',
    summary: 'Shows organization verification totals, completed/pending/review counts, success rate, category mix, and recent verification activity.',
    availableActions: ['Verify a document', 'Open Smart Scan', 'View verification history', 'Open Reports']
  },
  smartscan: {
    id: 'smartscan',
    label: 'Smart Scan',
    summary: 'Auto-classifies uploaded images, PDFs, or camera captures into Aadhaar, PAN, Passport, Driving Licence, Voter ID, or Certificates before routing to verification.',
    availableActions: ['Upload document files', 'Switch to Verify Document', 'Open Identity Check']
  },
  verify: {
    id: 'verify',
    label: 'Verify Document',
    summary: 'Runs document type checks, OCR extraction, layout/typography inspection, tamper indicators, and local format rules, plus report generation.',
    availableActions: ['Upload document', 'Compare face from document', 'Generate Report', 'Download Official Report (PDF)']
  },
  identity: {
    id: 'identity',
    label: 'Identity Check',
    summary: 'Performs on-device face comparison against an ID portrait using a live camera and randomized anti-spoof liveness challenges (smile, look up, turn left/right).',
    availableActions: ['Start camera', 'Compare faces', 'Go to Verify Document', 'Download Face & Liveness Report']
  },
  cyberintel: {
    id: 'cyberintel',
    label: 'Cyber Intelligence',
    summary: 'Displays identity correlation and demo screening signals. Authoritative criminal record checks require formal consent and authorized human review.',
    availableActions: ['Review screening summary', 'Open Reports']
  },
  digilocker: {
    id: 'digilocker',
    label: 'Integrations',
    summary: 'Manages external verification source connections, API keys, and DigiLocker-style integration posture.',
    availableActions: ['Return to Dashboard', 'Open Verify Document']
  },
  history: {
    id: 'history',
    label: 'Verification History',
    summary: 'Lists recent verification sessions, statuses, risk levels, issues, and case IDs.',
    availableActions: ['Open Reports', 'Verify another document']
  },
  reports: {
    id: 'reports',
    label: 'Reports',
    summary: 'Compiles official forensic verification dossiers with extracted details, multi-layer detection matrix, findings, SHA-256 commitments, PDF download, and CSV export.',
    availableActions: ['Download Official PDF (requires confirmation)', 'Export CSV (requires confirmation)', 'Print View']
  },
  settings: {
    id: 'settings',
    label: 'Profile & Settings',
    summary: 'Controls operator profile details, light/dark workspace appearance, and privacy posture.',
    availableActions: ['Return to Dashboard']
  }
};

export const CRIVEX_TRUSTED_KB = `
CRIVEX PLATFORM FACT SHEET (AUTHORITATIVE KNOWLEDGE BASE):
1. Platform Purpose:
   - Crivex is an AI-assisted document verification, tamper-detection, on-device biometric face & liveness comparison, and B2B verification workflow platform.
   - Crivex distinguishes local optical/layout verification ("Format & layout verified locally — no official government database accessed") from authoritative issuer/database verification.

2. Verification Status Definitions (Never conflate these):
   - VERIFIED / MATCH: All checked structural, format, and (where enabled) issuer checks passed with no detected tampering.
   - STRUCTURE_PASSED / LOCAL MATCH: Printed headings, layout zones, and identifier formats passed local optical inspection; no government registry (UIDAI/NSDL/Passport Seva) was contacted unless explicitly integrated.
   - NEEDS_REVIEW (Suspicious / Inconclusive): Ambiguous OCR quality, missing expected fields, low image clarity, or minor layout anomalies that require authorized human reviewer sign-off rather than automated rejection.
   - FAILED / REJECTED / MISMATCH: Clear mismatch, format violation (e.g., invalid Aadhaar digit length or mismatched QR payload), typography defect on authority headings, or detected tampering/splicing indicator. Remember: a suspicious finding or mismatch is a risk indicator for human review, NOT a legal declaration of criminal guilt.
   - UNABLE_TO_VERIFY: Insufficient facial/text signal or obstructed capture; user should re-upload a clearer document or re-center in even lighting.

3. OCR, Confidence Scores & Common Submission Fixes:
   - OCR (Optical Character Recognition) extracts printed text (Name, DOB, Gender, Document Number, Father/Care Of). Glare, tilt, cropping, low resolution, or handwritten blur lowers confidence scores.
   - To fix failed/inconclusive submissions: capture full document edges on a flat surface in even light, avoid flash glare over holograms/QR codes, select the matching document category, or use Smart Scan.

4. Corporate B2B Background Verification Workflow:
   - Authorized organizations authenticate via JWT or scoped API keys, upload documents, create verification requests scoped to their organizationId (multi-tenant isolation), execute modular checks, require explicit candidate consent before litigation/watchlist screening, and finalize decisions via an authorized Human Review Queue (REVIEWER / ADMIN / OWNER roles).

5. Legal, Privacy & DPDP Act 2023 General Information (NOT Formal Legal Advice):
   - Always clarify: Crivi provides general legal and privacy information for educational/platform transparency, NOT formal legal advice; users should consult a qualified advocate for case-specific legal counsel.
   - Consent & Purpose Limitation: Under India's Digital Personal Data Protection (DPDP) Act, 2023, processing personal identity data generally requires clear notice and free, specific, informed, unambiguous consent for the stated verification purpose.
   - Data Retention & Minimization: Crivex's biometric face & liveness comparison runs locally in the user's browser; Crivi voice assistant transcripts stay session-isolated in temporary memory (max 15 min TTL, redacted of raw IDs) and are never stored in permanent audit logs.
   - Correction, Erasure & Grievance Redressal: Data Principals may request correction of inaccurate extracted details, withdrawal of consent / erasure where legally permissible, or raise grievances with the organization's Grievance Officer / Data Protection Officer; unresolved grievances under DPDP Act 2023 are escalateable to the Data Protection Board of India once operationalized.
   - Section 63 Bharatiya Sakshya Adhiniyam (BSA), 2023: Electronic records and automated outputs presented as evidence in Indian legal proceedings require statutory certification and chain-of-custody controls; automated Crivex screening flags are investigative aids, not standalone judicial proof.
   - Hard Boundaries: Crivi cannot unilaterally declare anyone a criminal, make hiring/employment eligibility decisions, dispatch police alerts, or disclose private location data.
`.trim();
