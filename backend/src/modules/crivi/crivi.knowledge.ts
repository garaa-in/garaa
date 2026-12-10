/**
 * Curated Crivex Verification, Workflow, Privacy, and General Legal Reference Base.
 * Strictly factual: distinguishes local layout verification vs authoritative checks,
 * suspicious findings vs confirmed fraud, and general legal information vs legal advice.
 */

export interface CrivexPageKnowledge {
  id: string;
  label: string;
  labelHi: string;
  labelMr: string;
  summary: string;
  summaryHi: string;
  summaryMr: string;
  availableActions: string[];
}

export const CRIVEX_PAGE_KNOWLEDGE: Record<string, CrivexPageKnowledge> = {
  landing: {
    id: 'landing',
    label: 'Crivex Home',
    labelHi: 'क्रिवेक्स होम',
    labelMr: 'क्रिव्हेक्स मुख्य पृष्ठ',
    summary: 'Overview of Crivex AI document verification, face matching, fraud detection, and cyber intelligence tools.',
    summaryHi: 'यहाँ क्रिवेक्स के एआई डॉक्यूमेंट वेरिफिकेशन, फेस मैचिंग, फ्रॉड डिटेक्शन और साइबर इंटेलिजेंस टूल्स का पूरा परिचय है।',
    summaryMr: 'येथे क्रिव्हेक्सच्या एआय दस्तऐवज पडताळणी, चेहरा जुळवणी, फसवणूक ओळख आणि सायबर इंटेलिजन्स साधनांची माहिती आहे.',
    availableActions: ['Start verification workspace', 'Open Dashboard', 'Launch Shield']
  },
  dashboard: {
    id: 'dashboard',
    label: 'Dashboard',
    labelHi: 'डैशबोर्ड',
    labelMr: 'डॅशबोर्ड',
    summary: 'Shows organization verification totals, completed/pending/review counts, success rate, category mix, and recent verification activity.',
    summaryHi: 'यह डैशबोर्ड कुल वेरिफिकेशन संख्या, पूर्ण और समीक्षा के लिए लंबित जांच, सफलता दर और हाल की गतिविधियाँ दिखाता है।',
    summaryMr: 'हा डॅशबोर्ड एकूण पडताळणी संख्या, पूर्ण आणि मानवी पुनरावलोकनासाठी प्रलंबित कामे, यश दर व अलीकडील नोंदी दाखवतो.',
    availableActions: ['Verify a document', 'Open Smart Scan', 'View verification history', 'Open Reports']
  },
  smartscan: {
    id: 'smartscan',
    label: 'Smart Scan',
    labelHi: 'स्मार्ट स्कैन',
    labelMr: 'स्मार्ट स्कॅन',
    summary: 'Auto-classifies uploaded images, PDFs, or camera captures into Aadhaar, PAN, Passport, Driving Licence, Voter ID, or Certificates before routing to verification.',
    summaryHi: 'स्मार्ट स्कैन अपलोड किए गए फोटो, पीडीएफ या कैमरे की तस्वीर को अपने आप आधार, पैन, पासपोर्ट, लाइसेंस या सर्टिफिकेट के रूप में पहचानकर वेरिफिकेशन के लिए भेजता है।',
    summaryMr: 'स्मार्ट स्कॅन अपलोड केलेला फोटो, पीडीएफ किंवा कॅमेरा छायाचित्र आपोआप आधार, पॅन, पासपोर्ट, परवाना किंवा प्रमाणपत्र म्हणून ओळखून पडताळणीसाठी पाठवतो.',
    availableActions: ['Upload document files', 'Switch to Verify Document', 'Open Identity Check']
  },
  verify: {
    id: 'verify',
    label: 'Verify Document',
    labelHi: 'दस्तावेज़ सत्यापन',
    labelMr: 'दस्तऐवज पडताळणी',
    summary: 'Runs document type checks, OCR extraction, layout/typography inspection, tamper indicators, and local format rules, plus report generation.',
    summaryHi: 'यह पेज दस्तावेज़ के प्रकार, OCR से पढ़े गए नाम व नंबर, सरकारी हेडिंग की स्पेलिंग, लेआउट और छेड़छाड़ के संकेतों की जांच करता है तथा रिपोर्ट तैयार करता है।',
    summaryMr: 'हे पृष्ठ दस्तऐवजाचा प्रकार, OCR ने वाचलेला मजकूर, सरकारी शीर्षकाचे स्पेलिंग, रचना आणि छेडछाडीचे संकेत तपासते आणि पडताळणी अहवाल तयार करते.',
    availableActions: ['Upload document', 'Compare face from document', 'Generate Report', 'Download Official Report (PDF)']
  },
  identity: {
    id: 'identity',
    label: 'Identity Check',
    labelHi: 'आइडेंटिटी चेक',
    labelMr: 'ओळख तपासणी',
    summary: 'Performs on-device face comparison against an ID portrait using a live camera and randomized anti-spoof liveness challenges (smile, look up, turn left/right).',
    summaryHi: 'यह पेज सीधे आपके ब्राउज़र में लाइव कैमरे और एंटी-स्पूफिंग जांच (जैसे मुस्कुराना, ऊपर या बाएँ-दाएँ देखना) के ज़रिए आईडी फोटो से चेहरे का मिलान करता है।',
    summaryMr: 'हे पृष्ठ तुमच्या ब्राउझरमध्येच लाइव्ह कॅमेरा आणि अँटी-स्पूफिंग तपासणीद्वारे (हसणे, वर किंवा डावी-उजवीकडे पाहणे) ओळखपत्रावरील फोटोशी चेहरा जुळवून पाहते.',
    availableActions: ['Start camera', 'Compare faces', 'Go to Verify Document', 'Download Face & Liveness Report']
  },
  cyberintel: {
    id: 'cyberintel',
    label: 'Cyber Intelligence',
    labelHi: 'साइबर इंटेलिजेंस',
    labelMr: 'सायबर इंटेलिजन्स',
    summary: 'Displays identity correlation and demo screening signals. Authoritative criminal record checks require formal consent and authorized human review.',
    summaryHi: 'यहाँ पहचान सहसंबंध और डेमो स्क्रीनिंग सिग्नल दिखते हैं। किसी भी कानूनी या आपराधिक रिकॉर्ड की पुष्टि के लिए औपचारिक सहमति और मानव समीक्षा ज़रूरी होती है।',
    summaryMr: 'येथे ओळख सहसंबंध आणि डेमो तपासणी संकेत दिसतात. कोणत्याही कायदेशीर किंवा गुन्हेगारी नोंदीची पडताळणी करण्यासाठी संमती व मानवी पुनरावलोकन आवश्यक असते.',
    availableActions: ['Review screening summary', 'Open Reports']
  },
  digilocker: {
    id: 'digilocker',
    label: 'Integrations',
    labelHi: 'इंटीग्रेशन',
    labelMr: 'इंटिग्रेशन',
    summary: 'Manages external verification source connections, API keys, and DigiLocker-style integration posture.',
    summaryHi: 'यहाँ डिजिलॉकर और बाहरी सत्यापन स्रोतों के कनेक्शन व एपीआई सेटिंग्स प्रबंधित की जाती हैं।',
    summaryMr: 'येथे डिजिलॉकर आणि बाह्य पडताळणी स्रोतांचे कनेक्शन व एपीआय सेटिंग्ज व्यवस्थापित केल्या जातात.',
    availableActions: ['Return to Dashboard', 'Open Verify Document']
  },
  history: {
    id: 'history',
    label: 'Verification History',
    labelHi: 'वेरिफिकेशन हिस्ट्री',
    labelMr: 'पडताळणी इतिहास',
    summary: 'Lists recent verification sessions, statuses, risk levels, issues, and case IDs.',
    summaryHi: 'यह पेज आपकी पिछली सभी वेरिफिकेशन जांचों की सूची, स्थिति, जोखिम स्तर और केस आईडी दिखाता है।',
    summaryMr: 'हे पृष्ठ तुमच्या अलीकडील सर्व पडताळण्यांची यादी, स्थिती, जोखीम पातळी आणि केस क्रमांक दाखवते.',
    availableActions: ['Open Reports', 'Verify another document']
  },
  reports: {
    id: 'reports',
    label: 'Reports',
    labelHi: 'रिपोर्ट्स',
    labelMr: 'अहवाल',
    summary: 'Compiles official forensic verification dossiers with extracted details, multi-layer detection matrix, findings, SHA-256 commitments, PDF download, and CSV export.',
    summaryHi: 'यहाँ निकाले गए विवरण, जांच मैट्रिक्स, निष्कर्ष और SHA-256 प्रमाण के साथ आधिकारिक पीडीएफ व सीएसवी रिपोर्ट तैयार व डाउनलोड की जाती है।',
    summaryMr: 'येथे काढलेली माहिती, तपासणी तक्ता, निष्कर्ष आणि SHA-256 पुराव्यासह अधिकृत पीडीएफ व सीएसवी अहवाल डाउनलोड करता येतात.',
    availableActions: ['Download Official PDF (requires confirmation)', 'Export CSV (requires confirmation)', 'Print View']
  },
  settings: {
    id: 'settings',
    label: 'Profile & Settings',
    labelHi: 'प्रोफ़ाइल और सेटिंग्स',
    labelMr: 'प्रोफाईल आणि सेटिंग्ज',
    summary: 'Controls operator profile details, light/dark workspace appearance, and privacy posture.',
    summaryHi: 'यहाँ से आप अपनी ऑपरेटर प्रोफ़ाइल, लाइट या डार्क थीम और गोपनीयता सेटिंग्स बदल सकते हैं।',
    summaryMr: 'येथून तुम्ही ऑपरेटर प्रोफाईल, लाइट किंवा डार्क थीम आणि गोपनीयता सेटिंग्ज बदलू शकता.',
    availableActions: ['Return to Dashboard']
  },
  shield: {
    id: 'shield',
    label: 'Garaa Shield',
    labelHi: 'गारा शील्ड',
    labelMr: 'गारा शील्ड',
    summary: 'Garaa Shield provides real-time cybersecurity monitoring, API security telemetry, attack reconstruction, incident triage, threat intelligence, and audit logging.',
    summaryHi: 'गारा शील्ड रीयल-टाइम साइबर सुरक्षा निगरानी, एपीआई सुरक्षा टेलीमेट्री, हमले के पुनर्निर्माण, घटना समीक्षा और ऑडिट लॉग प्रदान करता है।',
    summaryMr: 'गारा शील्ड रिअल-टाइम सायबर सुरक्षा देखरेख, API सुरक्षा टेलीमेट्री, हल्ल्यांचे विश्लेषण, घटना व्यवस्थापन आणि ऑडिट लॉग प्रदान करते.',
    availableActions: ['Open Dashboard', 'Open Verify Document', 'Open Reports', 'Go Back']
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
