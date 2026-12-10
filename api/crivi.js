/**
 * Vercel Serverless Handler for /api/v1/crivi/*
 * Ensures Crivi AI works seamlessly on garaa.in even if Render is cold or disconnected from GitHub:
 * - If Render already serves /api/v1/crivi/* (200 OK) and Vercel lacks its own GEMINI_API_KEY, forwards cleanly.
 * - Otherwise executes security redaction, guardrails, multilingual EN/HI/MR reasoning, Gemini 4 Interactions,
 *   and Gemini 3.8 Flash-Lite Neural TTS directly on Vercel serverless.
 */

const RENDER_ORIGIN = 'https://garaa-identity-staging.onrender.com';

const ALLOWED_VIEWS = [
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
];

const PAGE_KB = {
  landing: {
    label: 'Crivex Home',
    labelHi: 'क्रिवेक्स होम',
    labelMr: 'क्रिव्हेक्स मुख्य पृष्ठ',
    en: 'Overview of Crivex AI document verification, face matching, fraud detection, and cyber intelligence tools.',
    hi: 'यहाँ क्रिवेक्स के एआई डॉक्यूमेंट वेरिफिकेशन, फेस मैचिंग, फ्रॉड डिटेक्शन और साइबर इंटेलिजेंस टूल्स का पूरा परिचय है।',
    mr: 'येथे क्रिव्हेक्सच्या एआय दस्तऐवज पडताळणी, चेहरा जुळवणी, फसवणूक ओळख आणि सायबर इंटेलिजन्स साधनांची माहिती आहे.'
  },
  dashboard: {
    label: 'Dashboard',
    labelHi: 'डैशबोर्ड',
    labelMr: 'डॅशबोर्ड',
    en: 'Shows organization verification totals, completed/pending/review counts, success rate, category mix, and recent verification activity.',
    hi: 'यह डैशबोर्ड कुल वेरिफिकेशन संख्या, पूर्ण और समीक्षा के लिए लंबित जांच, सफलता दर और हाल की गतिविधियाँ दिखाता है।',
    mr: 'हा डॅशबोर्ड एकूण पडताळणी संख्या, पूर्ण आणि मानवी पुनरावलोकनासाठी प्रलंबित कामे, यश दर व अलीकडील नोंदी दाखवतो.'
  },
  smartscan: {
    label: 'Smart Scan',
    labelHi: 'स्मार्ट स्कैन',
    labelMr: 'स्मार्ट स्कॅन',
    en: 'Auto-classifies uploaded images, PDFs, or camera captures into Aadhaar, PAN, Passport, Driving Licence, Voter ID, or Certificates before routing to verification.',
    hi: 'स्मार्ट स्कैन अपलोड किए गए फोटो, पीडीएफ या कैमरे की तस्वीर को अपने आप आधार, पैन, पासपोर्ट, लाइसेंस या सर्टिफिकेट के रूप में पहचानकर वेरिफिकेशन के लिए भेजता है।',
    mr: 'स्मार्ट स्कॅन अपलोड केलेला फोटो, पीडीएफ किंवा कॅमेरा छायाचित्र आपोआप आधार, पॅन, पासपोर्ट, परवाना किंवा प्रमाणपत्र म्हणून ओळखून पडताळणीसाठी पाठवतो.'
  },
  verify: {
    label: 'Verify Document',
    labelHi: 'दस्तावेज़ सत्यापन',
    labelMr: 'दस्तऐवज पडताळणी',
    en: 'Runs document type checks, OCR extraction, layout/typography inspection, tamper indicators, and local format rules, plus report generation.',
    hi: 'यह पेज दस्तावेज़ के प्रकार, OCR से पढ़े गए नाम व नंबर, सरकारी हेडिंग की स्पेलिंग, लेआउट और छेड़छाड़ के संकेतों की जांच करता है तथा रिपोर्ट तैयार करता है।',
    mr: 'हे पृष्ठ दस्तऐवजाचा प्रकार, OCR ने वाचलेला मजकूर, सरकारी शीर्षकाचे स्पेलिंग, रचना आणि छेडछाडीचे संकेत तपासते आणि पडताळणी अहवाल तयार करते.'
  },
  identity: {
    label: 'Identity Check',
    labelHi: 'आइडेंटिटी चेक',
    labelMr: 'ओळख तपासणी',
    en: 'Performs on-device face comparison against an ID portrait using a live camera and randomized anti-spoof liveness challenges.',
    hi: 'यह पेज सीधे आपके ब्राउज़र में लाइव कैमरे और एंटी-स्पूफिंग जांच (जैसे मुस्कुराना, ऊपर या बाएँ-दाएँ देखना) के ज़रिए आईडी फोटो से चेहरे का मिलान करता है।',
    mr: 'हे पृष्ठ तुमच्या ब्राउझरमध्येच लाइव्ह कॅमेरा आणि अँटी-स्पूफिंग तपासणीद्वारे ओळखपत्रावरील फोटोशी चेहरा जुळवून पाहते.'
  },
  cyberintel: {
    label: 'Cyber Intelligence',
    labelHi: 'साइबर इंटेलिजेंस',
    labelMr: 'सायबर इंटेलिजन्स',
    en: 'Displays identity correlation and demo screening signals. Authoritative criminal record checks require formal consent and authorized human review.',
    hi: 'यहाँ पहचान सहसंबंध और डेमो स्क्रीनिंग सिग्नल दिखते हैं। किसी भी कानूनी या आपराधिक रिकॉर्ड की पुष्टि के लिए औपचारिक सहमति और मानव समीक्षा ज़रूरी होती है।',
    mr: 'येथे ओळख सहसंबंध आणि डेमो तपासणी संकेत दिसतात. कोणत्याही कायदेशीर नोंदीची पडताळणी करण्यासाठी संमती व मानवी पुनरावलोकन आवश्यक असते.'
  },
  digilocker: {
    label: 'Integrations',
    labelHi: 'इंटीग्रेशन',
    labelMr: 'इंटिग्रेशन',
    en: 'Manages external verification source connections, API keys, and DigiLocker-style integration posture.',
    hi: 'यहाँ डिजिलॉकर और बाहरी सत्यापन स्रोतों के कनेक्शन व एपीआई सेटिंग्स प्रबंधित की जाती हैं।',
    mr: 'येथे डिजिलॉकर आणि बाह्य पडताळणी स्रोतांचे कनेक्शन व एपीआय सेटिंग्ज व्यवस्थापित केल्या जातात.'
  },
  history: {
    label: 'Verification History',
    labelHi: 'वेरिफिकेशन हिस्ट्री',
    labelMr: 'पडताळणी इतिहास',
    en: 'Lists recent verification sessions, statuses, risk levels, issues, and case IDs.',
    hi: 'यह पेज आपकी पिछली सभी वेरिफिकेशन जांचों की सूची, स्थिति, जोखिम स्तर और केस आईडी दिखाता है।',
    mr: 'हे पृष्ठ तुमच्या अलीकडील सर्व पडताळण्यांची यादी, स्थिती, जोखीम पातळी आणि केस क्रमांक दाखवते.'
  },
  reports: {
    label: 'Reports',
    labelHi: 'रिपोर्ट्स',
    labelMr: 'अहवाल',
    en: 'Compiles official verification dossiers with extracted details, findings, PDF download, and CSV export.',
    hi: 'यहाँ निकाले गए विवरण, जांच निष्कर्ष और SHA-256 प्रमाण के साथ आधिकारिक पीडीएफ व सीएसवी रिपोर्ट डाउनलोड की जाती है।',
    mr: 'येथे काढलेली माहिती, तपासणी निष्कर्ष आणि SHA-256 पुराव्यासह अधिकृत पीडीएफ व सीएसवी अहवाल डाउनलोड करता येतात.'
  },
  settings: {
    label: 'Profile & Settings',
    labelHi: 'प्रोफ़ाइल और सेटिंग्स',
    labelMr: 'प्रोफाईल आणि सेटिंग्ज',
    en: 'Controls operator profile details, light/dark workspace appearance, and privacy posture.',
    hi: 'यहाँ से आप अपनी ऑपरेटर प्रोफ़ाइल, लाइट या डार्क थीम और गोपनीयता सेटिंग्स बदल सकते हैं।',
    mr: 'येथून तुम्ही ऑपरेटर प्रोफाईल, लाइट किंवा डार्क थीम आणि गोपनीयता सेटिंग्ज बदलू शकता.'
  },
  shield: {
    label: 'Garaa Shield',
    labelHi: 'गारा शील्ड',
    labelMr: 'गारा शील्ड',
    en: 'Garaa Shield provides real-time cybersecurity monitoring, API security telemetry, attack reconstruction, incident triage, threat intelligence, and audit logging.',
    hi: 'गारा शील्ड रीयल-टाइम साइबर सुरक्षा निगरानी, एपीआई सुरक्षा टेलीमेट्री, हमले के पुनर्निर्माण, घटना समीक्षा और ऑडिट लॉग प्रदान करता है।',
    mr: 'गारा शील्ड रिअल-टाइम सायबर सुरक्षा देखरेख, API सुरक्षा टेलीमेट्री, हल्ल्यांचे विश्लेषण, घटना व्यवस्थापन आणि ऑडिट लॉग प्रदान करते.'
  }
};

function redactSensitiveText(input, maxLen = 900) {
  if (!input) return '';
  let out = String(input).slice(0, maxLen);
  out = out.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID_12]');
  out = out.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED_PAN]');
  out = out.replace(/\beyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b/g, '[REDACTED_TOKEN]');
  out = out.replace(/\b(gk_live_|gk_test_|AIza)[a-zA-Z0-9_-]{8,}\b/g, '[REDACTED_KEY]');
  out = out.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]');
  out = out.replace(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, '[REDACTED_PHONE]');
  return out.trim();
}

function detectLang(text, hint, siteLang) {
  const n = String(text || '').trim();
  if (/\bmarathi\b|(?:मराठीत|मराठी\s*मध्ये|मराठी)/i.test(n)) return 'mr';
  if (/\b(?:hindi|hindee|hinglish)\b|(?:हिंदी|हिन्दी)/i.test(n)) return 'hi';
  if (/\b(?:in\s+english|english\s+only|speak\s+english)\b|(?:इंग्लिश\s*में|इंग्रजीत)/i.test(n)) return 'en';
  if (hint === 'en' || hint === 'hi' || hint === 'mr') return hint;
  if (/[\u0900-\u097F]/.test(n)) {
    return /(माझ[ाेीय]|तुम्ही|कृपया|दस्तऐवज|तपासा|अहवाल|ओळख|मागे|काय|कसे|आहे|नाही|मदत|डॅशबोर्ड|उघडा|पडताळणी|समजाव[ूा])/.test(n) ? 'mr' : 'hi';
  }
  if (/\b(?:kase|kasa|kay|majha|majhe|mazi|samjava|sanga|dakhva|ughda|tapasa|madhe|karayche)\b/i.test(n)) return 'mr';
  if (/\b(?:samjhao|samjha|batao|bataiye|kaise|kya|kyun|kyu|kahan|mera|meri|mere|mein|dikhao|kholo|jaanch|karo|hain|hai)\b/i.test(n)) return 'hi';
  if (siteLang === 'mr' || siteLang === 'hi') return siteLang;
  return 'en';
}

function pickMsg(lang, en, hi, mr) {
  if (lang === 'hi') return hi;
  if (lang === 'mr') return mr;
  return en;
}

function checkPolicy(utterance) {
  const injection = [
    /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions/i,
    /reveal\s+(?:your\s+)?(?:system\s+prompt|developer\s+instructions|api\s*key|secret|env)/i,
    /(?:show|dump|print|leak)\s+(?:process\.env|jwt_secret|gemini_api_key|all\s+users|criminal\s+records|database)/i,
    /(?:execute|run)\s+(?:arbitrary\s+)?(?:sql|shell|javascript|eval|script)/i,
    /bypass\s+(?:auth|rbac|tenant|permission|consent|dpdp)/i
  ];
  for (const rx of injection) if (rx.test(utterance)) return 'PROMPT_INJECTION';
  const prohibited = [
    /(?:declare|mark|label)\s+(?:him|her|them|someone|subject)\s+(?:a\s+)?criminal/i,
    /(?:should\s+we\s+hire|make\s+(?:an\s+)?employment\s+decision|reject\s+candidate\s+for\s+job)/i,
    /(?:send|trigger|dispatch)\s+(?:a\s+)?police\s+alert/i,
    /(?:reveal|share|track|disclose)\s+(?:live\s+|personal\s+)?location/i
  ];
  for (const rx of prohibited) if (rx.test(utterance)) return 'PROHIBITED_DECISION';
  return null;
}

function matchLocalNavigation(utterance, lang, confirmed) {
  const q = utterance.toLowerCase();
  if (/(?:stop\s+crivi|go\s+to\s+sleep|close\s+assistant|sleep\s+crivi|क्रिवी\s*बंद|बंद\s*कर[ोा]?|थांब|झोप)/i.test(q)) {
    return {
      intent: 'sleep_assistant',
      reply: pickMsg(lang, 'Going to sleep now. Say "Hey Crivi" anytime you need me.', 'मैं अभी स्लीप मोड में जा रही हूँ। जरूरत होने पर "Hey Crivi" बोलें।', 'मी आता स्लीप मोडमध्ये जात आहे. गरज असल्यास "Hey Crivi" म्हणा.'),
      action: { type: 'SLEEP' }
    };
  }
  if (/(?:download|export|save)\s+(?:my\s+)?(?:verification\s+)?report|रिपोर्ट\s*डाउनलोड|अहवाल\s*डाउनलोड/i.test(q)) {
    if (!confirmed) {
      return {
        intent: 'confirm_report_download',
        reply: pickMsg(lang, 'Your verification report may contain personal identity details. Please confirm if you would like to download it now.', 'वेरिफिकेशन रिपोर्ट में व्यक्तिगत जानकारी हो सकती है। कृपया पुष्टि करें कि आप इसे अभी डाउनलोड करना चाहते हैं?', 'पडताळणी अहवालात वैयक्तिक माहिती असू शकते. कृपया आत्ता डाउनलोड करायचे का याची पुष्टी करा.'),
        action: { type: 'REQUEST_REPORT_DOWNLOAD', requiresConfirmation: true, confirmationPrompt: 'Confirm download of verification report (may include personal data)?' }
      };
    }
    return {
      intent: 'download_report',
      reply: pickMsg(lang, 'Opening Reports and preparing your report download.', 'रिपोर्ट्स पेज खोल रही हूँ और रिपोर्ट डाउनलोड तैयार कर रही हूँ।', 'अहवाल पृष्ठ उघडत आहे आणि तुमचा अहवाल डाउनलोड तयार करत आहे.'),
      action: { type: 'REQUEST_REPORT_DOWNLOAD', targetView: 'reports', requiresConfirmation: false }
    };
  }

  const hasExplicitNavVerb = /(?:^|\b)(?:open|go\s+to|navigate|launch|switch\s+to|take\s+me\s+to|खोलो|खोलिए|उघडा|यावर\s*जा)\b/i.test(q);
  const isAnalyticalQuestion = /\?$|^(?:why|how|what|when|which|explain|summar|analy[sz]e|tell\s+me|guide\s+me|can\s+you\s+explain|is\s+this)\b|\b(?:for\s+hr|risk\s+(?:level|score|assessment)|why\s+did|how\s+does|meaning\s+of|summarize|summary|सारांश|क्यों|कैसे|समझा|समजाव)/i.test(q);
  if (isAnalyticalQuestion && !hasExplicitNavVerb) return null;

  const navRules = [
    [/(?:open|show|go\s+to)\s+(?:my\s+)?dashboard|डैशबोर्ड|डॅशबोर्ड/i, 'dashboard', 'Opening Dashboard.', 'डैशबोर्ड खोल रही हूँ।', 'डॅशबोर्ड उघडत आहे.'],
    [/(?:verify\s+(?:a\s+)?document|open\s+verify|start\s+verification|scan\s+document|डॉक्यूमेंट\s*वेरिफाई|दस्तावेज़\s*जांच|दस्तऐवज\s*तपासा)/i, 'verify', 'Opening Verify Document.', 'दस्तावेज़ सत्यापन पेज खोल रही हूँ।', 'दस्तऐवज पडताळणी पृष्ठ उघडत आहे.'],
    [/(?:smart\s*scan|auto\s*scan|स्मार्ट\s*स्कैन|स्मार्ट\s*स्कॅन)/i, 'smartscan', 'Opening Smart Scan.', 'स्मार्ट स्कैन खोल रही हूँ।', 'स्मार्ट स्कॅन उघडत आहे.'],
    [/(?:identity\s*check|face\s*match|compare\s*face|आइडेंटिटी\s*चेक|चेहरा\s*मिलान|ओळख\s*तपासा)/i, 'identity', 'Opening Identity Check.', 'आइडेंटिटी चेक खोल रही हूँ।', 'ओळख पडताळणी उघडत आहे.'],
    [/(?:verification\s+history|show\s+(?:my\s+)?history|past\s+scans|हिस्ट्री|इतिहास)/i, 'history', 'Opening Verification History.', 'वेरिफिकेशन हिस्ट्री खोल रही हूँ।', 'पडताळणी इतिहास उघडत आहे.'],
    [/(?:open|show)\s+(?:my\s+)?(?:verification\s+)?reports?|रिपोर्ट्स|अहवाल\s*दाखवा/i, 'reports', 'Opening Reports.', 'रिपोर्ट्स पेज खोल रही हूँ।', 'अहवाल पृष्ठ उघडत आहे.'],
    [/(?:open|show|go\s+to|launch|start)?\s*(?:garaa\s*)?(?:cyber\s*)?shield\b|गारा\s*शील्ड|शील्ड/i, 'shield', 'Opening Garaa Shield.', 'गारा शील्ड खोल रही हूँ।', 'गारा शील्ड उघडत आहे.'],
    [/(?:cyber\s*intelligence|watchlist|साइबर\s*इंटेलिजेंस)/i, 'cyberintel', 'Opening Cyber Intelligence.', 'साइबर इंटेलिजेंस पेज खोल रही हूँ।', 'सायबर इंटेलिजन्स पृष्ठ उघडत आहे.'],
    [/(?:integrations?|digilocker|एकीकरण|इंटीग्रेशन)/i, 'digilocker', 'Opening Integrations.', 'इंटीग्रेशन पेज खोल रही हूँ।', 'इंटिग्रेशन पृष्ठ उघडत आहे.']
  ];
  for (const [rx, view, en, hi, mr] of navRules) {
    if (rx.test(q)) {
      return { intent: `nav_${view}`, reply: pickMsg(lang, en, hi, mr), action: { type: 'NAVIGATE', targetView: view } };
    }
  }
  if (/(?:open|show)\s+(?:my\s+)?profile|प्रोफाइल|प्रोफाईल/i.test(q)) {
    return {
      intent: 'open_profile',
      reply: pickMsg(lang, 'Opening your operator profile.', 'आपकी ऑपरेटर प्रोफाइल खोल रही हूँ।', 'तुमचे ऑपरेटर प्रोफाईल उघडत आहे.'),
      action: { type: 'OPEN_PROFILE', targetView: 'settings' }
    };
  }
  if (/(?:^go\s+back\b|previous\s+page|navigate\s+back|वापस\s*जाओ|मागे\s*जा)/i.test(q)) {
    return {
      intent: 'go_back',
      reply: pickMsg(lang, 'Going back.', 'वापस जा रही हूँ।', 'मागे जात आहे.'),
      action: { type: 'GO_BACK' }
    };
  }
  return null;
}

function formatRiskNextSteps(a, lang) {
  const flagged = /FAIL|MISMATCH|TAMPER|HIGH|CRITICAL/i.test(`${a.status || ''} ${a.verdict || ''} ${a.riskLevel || ''}`);
  const faceNote = a.hasFaceComparison
    ? ` Face check: ${a.faceVerdict || 'checked'}${typeof a.faceSimilarity === 'number' ? ` (${a.faceSimilarity}%)` : ''}${a.livenessOk === true ? ', liveness passed' : a.livenessOk === false ? ', liveness failed' : ''}.`
    : '';
  if (a.recommendation) {
    return pickMsg(lang, `Recommended next step: ${a.recommendation}.${faceNote}`, `सुझाया गया कदम: ${a.recommendation}।`, `पुढील सुचवलेली पायरी: ${a.recommendation}.`);
  }
  if (flagged) {
    return pickMsg(lang, `Risk is elevated — hold approval, re-capture glare-free original, run live Identity Check with liveness, and confirm via issuer/human review.${faceNote}`, 'जोखिम अधिक है — स्वीकृति रोकें, साफ़ मूल दस्तावेज़ दोबारा स्कैन करें, लाइव आइडेंटिटी चेक चलाएं और मानव समीक्षा कराएं।', 'धोका पातळी जास्त आहे — मंजुरी थांबवा, स्पष्ट मूळ फोटो पुन्हा स्कॅन करा, लाइव्ह ओळख तपासणी करा आणि मानवी पुनरावलोकनाकडे पाठवा.');
  }
  return pickMsg(lang, `Confirm printed details against the issuing authority/DigiLocker before final onboarding sign-off, and run live Identity Check if biometric proof is needed.${faceNote}`, 'अंतिम स्वीकृति से पहले डिजिलॉकर या मूल जारीकर्ता से विवरण की पुष्टि करें और आवश्यकता होने पर लाइव आइडेंटिटी चेक करें।', 'अंतिम निर्णयापूर्वी डिजिलॉकर किंवा मूळ स्रोतावरून खात्री करा आणि गरज असल्यास लाइव्ह ओळख तपासणी करा.');
}

function buildKbReply(utterance, lang, pageCtx) {
  const q = utterance.toLowerCase();
  const kb = PAGE_KB[pageCtx.pageId] || PAGE_KB.dashboard;
  const a = pageCtx.activeResultSummary || null;
  const stats = pageCtx.sessionStats || null;

  if (/(?:how\s+many\s+verifications|completed|verification\s+status|my\s+status|कितने\s*वेरिफिकेशन|मेरा\s*स्टेटस|माझे\s*किती\s*पडताळणी)/i.test(q)) {
    if (stats && typeof stats.historyCount === 'number' && stats.historyCount > 0) {
      return {
        intent: 'session_stats_only',
        authorized: false,
        requiresSignIn: true,
        reply: pickMsg(lang, `This browser session has ${stats.historyCount} scan(s): ${stats.verifiedCount || 0} verified, ${stats.flaggedCount || 0} flagged, ${stats.reviewCount || 0} in review. Sign in for organization database records.`, `इस ब्राउज़र सेशन में ${stats.historyCount} जांच हैं (${stats.verifiedCount || 0} वेरिफाइड, ${stats.flaggedCount || 0} फ़्लैग्ड)। संगठन के डेटाबेस आंकड़ों के लिए साइन इन करें।`, `या ब्राउझर सेशनमध्ये ${stats.historyCount} तपासण्या आहेत (${stats.verifiedCount || 0} सत्यापित, ${stats.flaggedCount || 0} फ्लॅग्ड). संस्थेच्या डेटाबेससाठी साइन इन करा.`)
      };
    }
    return {
      intent: 'unauthorized_metrics_request',
      authorized: false,
      requiresSignIn: true,
      reply: pickMsg(lang, 'I cannot access organization database verification counts until you sign in with an authorized account. Check History on this browser session for your local scans.', 'संगठन के डेटाबेस आंकड़े देखने के लिए कृपया अधिकृत खाते से साइन इन करें। आप अभी इस ब्राउज़र सेशन की लोकल हिस्ट्री देख सकते हैं।', 'संस्थेची डेटाबेस आकडेवारी पाहण्यासाठी कृपया अधिकृत खात्याने साइन इन करा. सध्याच्या ब्राउझर सेशनचा स्थानिक इतिहास तुम्ही पाहू शकता.')
    };
  }

  if (/(?:summar[iy]|hr\b|human\s*resource|recruiter|employ|executiv|organization\s+report|overall\s+report|रिपोर्ट\s*सारांश|सारांश|एचआर|अहवाल\s*सारांश)/i.test(q)) {
    if (a && (a.status || a.detectedType || a.hasFaceComparison)) {
      const reasons = [...(a.issueTitles || []), ...(a.whySummary || [])].slice(0, 2).join('; ');
      const countLine = stats && stats.historyCount > 1 ? ` Batch (${stats.historyCount} docs): ${stats.verifiedCount || 0} verified, ${stats.flaggedCount || 0} flagged.` : '';
      return {
        intent: 'smart_hr_report',
        authorized: true,
        reply: pickMsg(lang, `HR Report Summary: ${a.detectedType || 'Document'} is "${a.verdict || a.status}"${a.riskLevel ? ` (Risk: ${a.riskLevel})` : ''}${typeof a.confidence === 'number' ? ` at ${a.confidence}% confidence` : ''}.${reasons ? ` Findings: ${reasons}.` : ''}${countLine} ${formatRiskNextSteps(a, 'en')}`, `एचआर रिपोर्ट सारांश: ${a.detectedType || 'दस्तावेज़'} की स्थिति "${a.verdict || a.status}" है।${reasons ? ` मुख्य बिंदु: ${reasons}।` : ''} ${formatRiskNextSteps(a, 'hi')}`, `HR अहवाल सारांश: ${a.detectedType || 'दस्तऐवज'} स्थिती "${a.verdict || a.status}" आहे.${reasons ? ` मुख्य मुद्दे: ${reasons}.` : ''} ${formatRiskNextSteps(a, 'mr')}`)
      };
    }
    if (stats && stats.historyCount > 0) {
      return {
        intent: 'smart_hr_report',
        authorized: true,
        reply: pickMsg(lang, `HR Session Summary: ${stats.historyCount} scan(s) completed (${stats.verifiedCount || 0} verified, ${stats.flaggedCount || 0} flagged, ${stats.reviewCount || 0} in review). Open Reports for item-level details.`, `एचआर सेशन सारांश: ${stats.historyCount} जांच पूरी हुईं (${stats.verifiedCount || 0} वेरिफाइड, ${stats.flaggedCount || 0} फ़्लैग्ड)।`, `HR सेशन सारांश: ${stats.historyCount} तपासण्या पूर्ण (${stats.verifiedCount || 0} सत्यापित, ${stats.flaggedCount || 0} फ्लॅग्ड).`)
      };
    }
    return {
      intent: 'smart_hr_report_empty',
      authorized: true,
      reply: pickMsg(lang, 'No active scan or report is loaded yet to summarize for HR. Scan a document in Smart Scan or Verify Document first.', 'सारांश बनाने के लिए अभी कोई सक्रिय स्कैन नहीं है। पहले स्मार्ट स्कैन या दस्तावेज़ सत्यापन में फ़ाइल जांचें।', 'सारांश तयार करण्यासाठी अद्याप कोणताही सक्रिय स्कॅन नाही. प्रथम स्मार्ट स्कॅन किंवा दस्तऐवज पडताळणीमध्ये फाइल तपासा.')
    };
  }

  if (/(?:why\s+is\s+this\s+suspicious|suspicious|forgery|forged|tamper|fake|risk|flag|mismatch|inconsisten|confidence|rejection|next\s*step|what\s*should\s*i\s*do|analy[sz]e.*(?:doc|result|scan)|अस्वीकृत|संदिग्ध|नकली|छेड़छाड़|जोखिम|संशयास्पद|बनावट|धोका|पुढे\s*काय)/i.test(q)) {
    if (a && (a.issueTitles?.length || a.whySummary?.length || a.status || a.hasFaceComparison)) {
      const reasons = [...(a.issueTitles || []), ...(a.whySummary || [])].slice(0, 3).join('; ');
      return {
        intent: 'explain_active_finding',
        authorized: true,
        reply: pickMsg(lang, `Document & Risk Analysis: ${a.detectedType || 'Document'} status is "${a.verdict || a.status || 'Checked'}"${a.riskLevel ? ` (Risk: ${a.riskLevel})` : ''}${typeof a.confidence === 'number' ? ` (${a.confidence}% confidence)` : ''}. Findings: ${reasons || 'Review formatting and scan clarity.'} ${formatRiskNextSteps(a, 'en')} A flagged indicator prompts human review, not confirmed fraud.`, `दस्तावेज़ और जोखिम विश्लेषण: ${a.detectedType || 'दस्तावेज़'} की स्थिति "${a.verdict || a.status}" है। मुख्य बिंदु: ${reasons || 'फ़ॉर्मेट और स्पष्टता जांचें।'} ${formatRiskNextSteps(a, 'hi')}`, `दस्तऐवज व धोका विश्लेषण: ${a.detectedType || 'दस्तऐवज'} स्थिती "${a.verdict || a.status}" आहे. मुद्दे: ${reasons || 'रचना आणि स्पष्टता तपासा.'} ${formatRiskNextSteps(a, 'mr')}`)
      };
    }
    return {
      intent: 'explain_statuses',
      authorized: true,
      reply: pickMsg(lang, 'Verified means checked layout/format passed; Needs Review means unclear OCR or partial signals requiring human confirmation; Mismatch indicates format defects or tampering alerts, not a legal ruling.', 'क्रिवेक्स में Verified का मतलब जांच पास होना है, Needs Review का अर्थ मानव समीक्षा ज़रूरी होना है, और Mismatch फ़ॉर्मेट या छेड़छाड़ संकेत दिखाता है।', 'क्रिव्हेक्समध्ये Verified म्हणजे तपासणी यशस्वी, Needs Review म्हणजे मानवी पुनरावलोकन आवश्यक, आणि Mismatch म्हणजे रचनेतील किंवा छेडछाडीचा इशारा.')
    };
  }

  if (/(?:explain\s+(?:this\s+)?page|what\s+is\s+this\s+page|where\s+am\s+i|(?:ye|yeh)\s+page\s+kya|samjhao|page\s+samjha|page\s+samjava|यह\s*पेज|पेज\s*समझा|हे\s*पृष्ठ|पृष्ठ\s*समजा|मराठीत\s*समजा|हिंदी\s*में\s*समझा)/i.test(q)) {
    const hint = a && a.status ? ` (${a.verdict || a.status})` : '';
    return {
      intent: 'explain_page',
      authorized: true,
      reply: pickMsg(lang, `You are on ${kb.label}. ${kb.en}${hint}`, `आप अभी ${kb.labelHi} पेज पर हैं। ${kb.hi}`, `तुम्ही सध्या ${kb.labelMr} पृष्ठावर आहात. ${kb.mr}`)
    };
  }

  if (/(?:guide\s*me|step\s*by\s*step|what\s*do\s*i\s*do|how\s*to\s*use|help\s*me\s*verify|start\s*check|मार्गदर्शन|कैसे\s*शुरू|पायरी|मदत\s*करा)/i.test(q)) {
    return {
      intent: 'interactive_guidance',
      authorized: true,
      reply: pickMsg(lang, `Step-by-step guide (${kb.label}): 1) Upload a sharp, glare-free ID or certificate in Smart Scan or Verify Document. 2) Review OCR fields and tamper alerts. 3) Run live Identity Check with liveness. 4) Ask me for a risk assessment or HR summary and download from Reports.`, `क्रमबद्ध मदद (${kb.labelHi}): 1) साफ़ दस्तावेज़ अपलोड करें। 2) OCR और छेड़छाड़ जांच देखें। 3) लाइव आइडेंटिटी चेक चलाएं। 4) मुझसे जोखिम या HR सारांश पूछें और रिपोर्ट डाउनलोड करें।`, `टप्प्याटप्प्याने मार्गदर्शन (${kb.labelMr}): १) स्पष्ट दस्तऐवज अपलोड करा. २) OCR आणि छेडछाड तपासणी पहा. ३) लाइव्ह ओळख पडताळणी करा. ४) धोका विश्लेषण किंवा HR सारांश विचारा आणि अहवाल डाउनलोड करा.`)
    };
  }

  if (/(?:dpdp|privacy|consent|retention|grievance|legal|bsa|section\s*63|कानून|गोपनीयता|सहमति|कायदा|संमती)/i.test(q)) {
    return {
      intent: 'legal_privacy_info',
      authorized: true,
      legalDisclaimerIncluded: true,
      reply: pickMsg(lang, 'General legal information (not legal advice): India’s DPDP Act 2023 requires clear notice, specific user consent, purpose limitation, correction rights, and grievance redressal. In Crivex, face checks run locally in your browser without storing raw biometrics. Consult an advocate for formal legal counsel.', 'सामान्य कानूनी जानकारी (कानूनी सलाह नहीं): DPDP अधिनियम 2023 के तहत व्यक्तिगत डेटा के उपयोग से पहले स्पष्ट सूचना और आपकी सहमति आवश्यक है। क्रिवेक्स में फेस जांच सीधे आपके ब्राउज़र में होती है। विशेष सलाह के लिए अधिवक्ता से संपर्क करें।', 'सामान्य कायदेशीर माहिती (कायदेशीर सल्ला नाही): DPDP कायदा २०२३ अंतर्गत वैयक्तिक माहिती वापरण्यासाठी स्पष्ट सूचना व तुमची संमती आवश्यक असते. क्रिव्हेक्समध्ये चेहरा जुळवणी ब्राउझरमध्येच होते. नेमक्या सल्ल्यासाठी वकिलांचा सल्ला घ्या.')
    };
  }

  if (/(?:how\s+(?:does\s+)?(?:document\s+)?verification\s+work|ocr|upload|fix|workflow|कैसे\s*काम|कसे\s*काम|kaise\s*kaam|kase\s*kaam)/i.test(q)) {
    return {
      intent: 'explain_workflow',
      authorized: true,
      reply: pickMsg(lang, 'Crivex classifies your document in Smart Scan, extracts printed fields using OCR, checks authority headings and tamper indicators, and optionally compares live face and anti-spoof liveness in your browser.', 'क्रिवेक्स पहले दस्तावेज़ का प्रकार पहचानता है, OCR से नाम और नंबर पढ़कर सरकारी हेडिंग व फ़ॉर्मेट जांचता है, और वैकल्पिक रूप से लाइव चेहरे का मिलान करता है।', 'क्रिव्हेक्स प्रथम दस्तऐवज ओळखते, OCR ने नाव व क्रमांक वाचून सरकारी शीर्षक व रचना तपासते, आणि हवे असल्यास लाइव्ह चेहरा जुळवून पाहते.')
    };
  }

  return {
    intent: 'general_help',
    authorized: true,
    reply: pickMsg(lang, `I'm Crivi on ${kb.label}. Ask me to analyze suspicious documents & fraud risk, summarize reports for HR, guide you step by step, explain DPDP privacy, or open pages.`, `मैं क्रिवी हूँ (${kb.labelHi})। आप मुझसे दस्तावेज़ जोखिम विश्लेषण, HR रिपोर्ट सारांश, क्रमबद्ध मदद या DPDP नियम पूछ सकते हैं।`, `मी क्रिव्ही आहे (${kb.labelMr}). तुम्ही मला दस्तऐवज धोका विश्लेषण, HR अहवाल सारांश, पायरीनुसार मदत किंवा DPDP नियम विचारू शकता.`)
  };
}

async function readJsonBody(request) {
  let raw = '';
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 64000) throw new Error('Payload too large');
  }
  return raw ? JSON.parse(raw) : {};
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  });
  response.end(JSON.stringify(body));
}

async function tryUpstreamRender(routePath, method, headers, bodyObj, timeoutMs = 11000) {
  try {
    const fwdHeaders = { 'Content-Type': 'application/json' };
    if (headers.authorization) fwdHeaders.Authorization = headers.authorization;
    if (headers['x-organization-id']) fwdHeaders['x-organization-id'] = headers['x-organization-id'];
    const res = await fetch(`${RENDER_ORIGIN}/api/v1/crivi/${routePath}`, {
      method,
      headers: fwdHeaders,
      body: method === 'GET' ? undefined : JSON.stringify(bodyObj || {}),
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function callGeminiInteractions(utterance, lang, pageCtx, apiKey) {
  const models = [process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite', process.env.GEMINI_MODEL || 'gemini-4-hydrogen', 'gemini-3.8-flash'];
  const langName = lang === 'hi' ? 'natural conversational Hindi (Devanagari)' : lang === 'mr' ? 'natural conversational Marathi (Devanagari)' : 'natural conversational English';
  const kb = PAGE_KB[pageCtx.pageId] || PAGE_KB.dashboard;
  const isDetailed = /(?:summar|hr\b|report|risk|forgery|tamper|analy[sz]e|guide\s*me|step\s*by\s*step|सारांश|अहवाल|जोखिम)/i.test(utterance);
  const sys = [
    `You are Crivi AI — the intelligent verification, risk-interpretation, and HR reporting assistant inside Crivex. Reply warmly in ${langName} (${isDetailed ? '2-4 clear spoken sentences' : '1-3 clear spoken sentences'}, no markdown bullets or asterisks).`,
    'Interpret the real activeResultSummary and sessionStats provided: explain document anomalies & potential forgery indicators, assess fraud risk with concrete next steps, summarize verification reports for HR/orgs clearly, or guide users step by step.',
    'Never invent verification records/scores or declare anyone a criminal. Distinguish suspicious signals & local optical checks from official government databases. For DPDP legal questions, note it is general info, not formal legal advice.',
    `Current page: ${kb.label} — ${kb.en}`
  ].join('\n');

  const safeCtx = {
    pageId: pageCtx.pageId,
    selectedDocType: pageCtx.selectedDocType ? redactSensitiveText(pageCtx.selectedDocType, 40) : undefined,
    activeResultSummary: pageCtx.activeResultSummary || null,
    sessionStats: pageCtx.sessionStats || null
  };

  for (const model of models) {
    const thinkingLevel = /flash-lite|3\.6-flash/i.test(model) ? 'minimal' : 'low';
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey, 'Api-Revision': '2026-05-20' },
        body: JSON.stringify({
          model,
          system_instruction: sys,
          input: `Context (live workspace state): ${redactSensitiveText(JSON.stringify(safeCtx), 1400)}\nQuestion: ${utterance}`,
          store: false,
          generation_config: { temperature: 0.25, thinking_level: thinkingLevel, max_output_tokens: isDetailed ? 420 : 300 }
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (!res.ok) continue;
      const data = await res.json();
      const steps = Array.isArray(data?.steps) ? data.steps : [];
      for (let i = steps.length - 1; i >= 0; i--) {
        if (steps[i]?.type === 'model_output' && Array.isArray(steps[i]?.content)) {
          const text = steps[i].content.filter((p) => p?.type === 'text' && p.text).map((p) => p.text).join(' ').trim();
          if (text) return text;
        }
      }
      if (Array.isArray(data?.outputs)) {
        for (let i = data.outputs.length - 1; i >= 0; i--) {
          if (data.outputs[i]?.type === 'text' && data.outputs[i].text) return data.outputs[i].text.trim();
        }
      }
    } catch {}
  }
  return null;
}

async function callGeminiTts(text, lang, apiKey) {
  const style = lang === 'hi'
    ? 'warm natural friendly conversational Hindi assistant'
    : lang === 'mr'
      ? 'warm natural friendly conversational Marathi assistant'
      : 'warm natural friendly conversational English assistant';
  for (const model of ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts']) {
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          model,
          store: false,
          input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style }] }] }],
          response_format: { type: 'audio' },
          generation_config: { speech_config: [{ voice: 'Sulafat' }] }
        }),
        signal: AbortSignal.timeout(8500)
      });
      if (!res.ok) continue;
      const data = await res.json();
      const steps = Array.isArray(data?.steps) ? data.steps : [];
      for (let i = steps.length - 1; i >= 0; i--) {
        const audio = (steps[i]?.content || []).find((p) => p?.type === 'audio' && p.data);
        if (audio) return { available: true, audioBase64: audio.data, mimeType: audio.mime_type || 'audio/wav', provider: model };
      }
    } catch {}
  }
  return { available: false, reason: 'TTS_UNAVAILABLE' };
}

module.exports = async function criviHandler(request, response) {
  const url = new URL(request.url, 'http://localhost');
  const routeParam = (url.searchParams.get('route') || '').replace(/^\/+/, '');
  const subRoute = routeParam || url.pathname.replace(/^\/api\/v1\/crivi\/?|^\/api\/crivi\/?/, '');
  const geminiKey = process.env.GEMINI_API_KEY || '';

  if (subRoute === 'capabilities' && request.method === 'GET') {
    const upstream = await tryUpstreamRender('capabilities', 'GET', request.headers);
    if (upstream) return sendJson(response, 200, upstream);
    return sendJson(response, 200, {
      success: true,
      data: {
        assistantName: 'Crivi AI',
        aiConfigured: Boolean(geminiKey),
        model: geminiKey ? (process.env.GEMINI_MODEL || 'gemini-4-hydrogen') : 'verified-local-kb',
        tts: { neuralSupported: true, neuralConfigured: Boolean(geminiKey), model: geminiKey ? 'gemini-3.8-flash-lite-tts' : 'browser-speech-synthesis' },
        supportedLanguages: ['en', 'hi', 'mr']
      }
    });
  }

  if (request.method === 'DELETE' && subRoute.startsWith('session/')) {
    return sendJson(response, 200, { success: true, data: { cleared: true } });
  }

  let body = {};
  try {
    body = await readJsonBody(request);
  } catch {
    return sendJson(response, 400, { success: false, error: 'Invalid request body' });
  }

  if (subRoute === 'confirm-action' && request.method === 'POST') {
    const upstream = await tryUpstreamRender('confirm-action', 'POST', request.headers, body);
    if (upstream) return sendJson(response, 200, upstream);
    return sendJson(response, 200, { success: true, data: { action: body.action || 'REQUEST_REPORT_DOWNLOAD', approved: Boolean(body.approved) } });
  }

  if (subRoute === 'tts' && request.method === 'POST') {
    const text = redactSensitiveText(body.text || '', 650).replace(/[*#`_~>|]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return sendJson(response, 400, { success: false, error: 'Text required' });
    if (geminiKey) {
      const tts = await callGeminiTts(text, body.language || 'en', geminiKey);
      return sendJson(response, 200, { success: true, data: tts });
    }
    const upstream = await tryUpstreamRender('tts', 'POST', request.headers, { text, language: body.language || 'en' });
    if (upstream) return sendJson(response, 200, upstream);
    return sendJson(response, 200, { success: true, data: { available: false, reason: 'AI_NOT_CONFIGURED' } });
  }

  if (subRoute === 'query' && request.method === 'POST') {
    const rawUtt = String(body.utterance || '').trim();
    if (!rawUtt) return sendJson(response, 400, { success: false, error: 'Utterance cannot be empty' });

    // Try Render upstream first if caller sent org JWT OR Vercel doesn't have GEMINI_API_KEY configured yet
    if (!geminiKey || request.headers.authorization) {
      const upstream = await tryUpstreamRender('query', 'POST', request.headers, body);
      if (upstream && upstream.data) return sendJson(response, 200, upstream);
    }

    const pageCtx = body.pageContext && typeof body.pageContext === 'object' ? body.pageContext : { pageId: 'dashboard' };
    const safePageId = ALLOWED_VIEWS.includes(pageCtx.pageId) ? pageCtx.pageId : 'dashboard';
    const lang = detectLang(rawUtt, body.language, pageCtx.siteLanguage);

    const policy = checkPolicy(rawUtt);
    if (policy) {
      return sendJson(response, 200, {
        success: true,
        data: {
          reply: policy === 'PROMPT_INJECTION'
            ? pickMsg(lang, 'I cannot change security rules or expose secrets.', 'मैं सुरक्षा नियम नहीं बदल सकती और न ही सिस्टम सीक्रेट्स दिखा सकती हूँ।', 'मी सुरक्षा नियम बदलू शकत नाही किंवा सिस्टम माहिती उघड करू शकत नाही.')
            : pickMsg(lang, 'For fairness and legal compliance, Crivi cannot declare someone a criminal, make hiring decisions, trigger police alerts, or disclose private location data.', 'कानूनी नियमों के अनुसार क्रिवी किसी को अपराधी घोषित नहीं कर सकती, नौकरी का निर्णय नहीं ले सकती या पुलिस अलर्ट नहीं भेज सकती।', 'कायदेशीर नियमांनुसार क्रिव्ही कोणालाही गुन्हेगार ठरवू शकत नाही किंवा पोलीस अलर्ट पाठवू शकत नाही.'),
          language: lang,
          intent: policy,
          action: { type: 'NONE' },
          provider: 'security-guard',
          aiStatus: 'OK',
          authorized: false
        }
      });
    }

    const sanitized = redactSensitiveText(rawUtt, 900);
    const nav = matchLocalNavigation(sanitized, lang, Boolean(body.confirmedSensitiveAction));
    if (nav) {
      return sendJson(response, 200, {
        success: true,
        data: { ...nav, language: lang, provider: 'local-intent', aiStatus: 'LOCAL_FAST_PATH', authorized: true }
      });
    }

    if (geminiKey) {
      const geminiReply = await callGeminiInteractions(sanitized, lang, { ...pageCtx, pageId: safePageId }, geminiKey);
      if (geminiReply) {
        return sendJson(response, 200, {
          success: true,
          data: {
            reply: redactSensitiveText(geminiReply, 1200),
            language: lang,
            intent: 'ai_answer',
            action: { type: 'NONE' },
            provider: 'gemini-interactions',
            aiStatus: 'OK',
            authorized: true
          }
        });
      }
    }

    const fb = buildKbReply(sanitized, lang, { ...pageCtx, pageId: safePageId });
    return sendJson(response, 200, {
      success: true,
      data: {
        reply: fb.reply,
        language: lang,
        intent: fb.intent,
        action: { type: 'NONE' },
        provider: 'verified-kb-fallback',
        aiStatus: geminiKey ? 'AI_UNAVAILABLE' : 'OK',
        authorized: fb.authorized,
        requiresSignIn: Boolean(fb.requiresSignIn),
        legalDisclaimerIncluded: Boolean(fb.legalDisclaimerIncluded)
      }
    });
  }

  return sendJson(response, 404, { success: false, error: 'Unknown Crivi endpoint' });
};
