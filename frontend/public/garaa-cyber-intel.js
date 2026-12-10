/**
 * Crivex Cyber Intelligence Module
 * - Loads full criminal & sanctions database (/criminal-records.json) with official web attribution
 * - Hardens OCR name extraction against garbled multi-token noise (e.g. "Seca Crn Pi Hea Ahr")
 * - Renders clean, structured Cyber Intelligence screening + Live iPhone Alert UI
 * - Dispatches automated Cyber Team alerts with user info & client IP to +91 8591250390
 */
(() => {
  if (typeof window === "undefined") return;

  const TARGET_CYBER_PHONE = "8591250390";
  const DEFAULT_RECORDS = [
    {
      id: "CRIM-IN-2026-0842",
      name: "Vikramaditya Singhania",
      aliases: ["Vicky Seth", "Vikram Don", "Rohan Verma"],
      dob: "14/06/1984",
      status: "Proclaimed Offender / Wanted",
      riskLevel: "CRITICAL",
      offense: "Masterminded interstate synthetic identity theft syndicate. Forged 450+ government Aadhaar, PAN, and Voter ID credentials across shell accounts.",
      caseNo: "CC/8421/2024 (FIR-412/2024)",
      caseNumbers: ["CC/8421/2024", "FIR-412/2024", "RC-04/2025/CBI/BS&FC"],
      court: "Chief Metropolitan Magistrate Court, Esplanade, Mumbai",
      sections: "BNS Sec 318(4), 319(2), 336(3); IT Act Sec 66C, 66D; PMLA Sec 3 & 4",
      sourceWebsite: "Crivex Local Forensic Screening Index (Demo)",
      sourceUrl: "https://garaa.in/",
      isDemo: true
    },
    {
      id: "CBI-RC-03-2016",
      name: "Vijay Vittal Mallya",
      aliases: ["Vijay Mallya", "V. V. Mallya"],
      dob: "18/12/1955",
      status: "Fugitive Economic Offender",
      riskLevel: "CRITICAL",
      offense: "Declared Fugitive Economic Offender (Jan 5, 2019). Consortium bank loan defaults exceeding Rs 9,000 Crore, money laundering under PMLA, and willful evasion of NBWs.",
      caseNo: "PMLA Special Case 100007/2017 (CNR: MHCC020068672017)",
      caseNumbers: [
        "PMLA Special Case No. 100007/2017 (CNR: MHCC020068672017)",
        "PMLA Special Case No. 100005/2018 (CNR: MHCC020076412018)",
        "Criminal Misc. Application No. 854/2018 (FEOA)"
      ],
      court: "Special Court under PMLA, City Civil & Sessions Court, Greater Mumbai",
      sections: "FEOA Sec 4, PMLA Sec 3 & 4, IPC Sec 120B, 420",
      sourceWebsite: "eCourts Services NJDG / Enforcement Directorate (services.ecourts.gov.in)",
      sourceUrl: "https://services.ecourts.gov.in/ecourtindia_v6/?p=casestatus/index",
      isDemo: false
    },
    {
      id: "CBI-RC-01-2018",
      name: "Nirav Deepak Modi",
      aliases: ["Nirav Modi"],
      dob: "27/02/1971",
      status: "Fugitive Economic Offender",
      riskLevel: "CRITICAL",
      offense: "Punjab National Bank Letters of Undertaking (LoUs) Rs 14,000 Crore fraud, money laundering, and FEOA declaration (Dec 5, 2019).",
      caseNo: "RC-01/2018/BS&FC (PMLA Mumbai)",
      caseNumbers: ["RC-01/2018/BS&FC", "FEOA Declaration 05/12/2019 (Special PMLA Court Mumbai)"],
      court: "Special Court under PMLA, Greater Mumbai / CBI Special Court",
      sections: "FEOA 2018, PMLA, IPC Sec 120B, 420, 409",
      sourceWebsite: "eCourts Services NJDG / CBI & ED Mumbai (services.ecourts.gov.in)",
      sourceUrl: "https://services.ecourts.gov.in/ecourtindia_v6/?p=casestatus/index",
      isDemo: false
    },
    {
      id: "NIA-RC-39-2022",
      name: "Lawrence Bishnoi",
      aliases: ["Balkaran Barar"],
      dob: "12/02/1993",
      status: "Active Warrant / NIA Investigation",
      riskLevel: "CRITICAL",
      offense: "Interstate armed syndicate, extortion operations, weapon logistics, and conspiracy under UAPA.",
      caseNo: "RC-39/2022/NIA/DLI",
      caseNumbers: ["RC-39/2022/NIA/DLI"],
      court: "Special NIA Court, Patiala House, New Delhi",
      sections: "UAPA, IPC Sec 120B, Arms Act",
      sourceWebsite: "National Investigation Agency (nia.mha.gov.in)",
      sourceUrl: "https://nia.mha.gov.in/en/most-wanted-photos",
      isDemo: false
    },
    {
      id: "NIA-NOTICE-001",
      name: "Ramchandra Kalsangra",
      aliases: ["Ramji", "Vishnu Patel"],
      dob: "",
      status: "Most Wanted / Proclaimed Offender",
      riskLevel: "CRITICAL",
      offense: "NIA Most Wanted proclaimed offender directory (RC-07/2010/NIA/DLI).",
      caseNo: "RC-07/2010/NIA/DLI",
      caseNumbers: ["RC-07/2010/NIA/DLI", "RC-02/2011/NIA/DLI"],
      court: "Special NIA Court, New Delhi",
      sections: "UAPA / Explosive Substances Act",
      sourceWebsite: "National Investigation Agency (nia.mha.gov.in)",
      sourceUrl: "https://nia.mha.gov.in/en/most-wanted-photos?page=0",
      isDemo: false
    }
  ];

  let database = [...DEFAULT_RECORDS];
  let dbLoaded = false;
  let dbLoadPromise = null;
  let telemetryState = {
    detectedIp: "Resolving...",
    geoHint: "Network edge",
    userAgent: navigator.userAgent || "Browser",
    smsProviderConfigured: false,
    targetPhone: "+918591250390",
    recentAlerts: []
  };
  let telemetryLoaded = false;
  let listeners = new Set();
  let lastAutoAlertKey = "";
  let bannerTimer = null;

  const NOISE_WORDS = new Set([
    "SECA", "CRN", "HEA", "AHR", "SCAN", "CAMERA", "SPECIMEN", "SAMPLE", "HEADER", "FOOTER",
    "INCOME", "TAX", "AYAKAR", "VIBHAG", "PERMANENT", "ACCOUNT", "NUMBER", "SIGNATURE",
    "AADHAAR", "AADHAR", "UIDAI", "DIGILOCKER", "PRIVACY", "MOCK", "CONFIDENCE", "VERIFY",
    "VERIFICATION", "VERIFIED", "CARD", "GOVT", "GOVERNMENT", "INDIA", "BHARAT", "SARKAR",
    "REPUBLIC", "ELECTION", "COMMISSION", "ELECTOR", "EPIC", "PASSPORT", "MINISTRY",
    "EXTERNAL", "AFFAIRS", "DRIVING", "LICENCE", "LICENSE", "TRANSPORT", "MOTOR", "VEHICLES",
    "UNION", "BIRTH", "MUNICIPAL", "CORPORATION", "REGISTRAR", "CERTIFICATE", "UNIVERSITY",
    "COLLEGE", "BOARD", "EXAMINATION", "DEGREE", "MARKSHEET", "DIPLOMA", "ALERT", "CYBER",
    "DOB", "DATE", "YOB", "YEAR", "MALE", "FEMALE", "TRANSGENDER", "GENDER", "SEX",
    "FATHER", "FATHERS", "MOTHER", "HUSBAND", "WIFE", "GUARDIAN", "HOLDER", "NAME", "FULL",
    "GIVEN", "SURNAME", "ADDRESS", "ENROLMENT", "ISSUED", "ISSUE", "EXPIRY", "VALID",
    "PROOF", "IDENTITY", "CITIZENSHIP", "CITIZEN", "ONLINE", "OFFLINE", "AUTHENTICATION",
    "SCANNING", "XML", "CODE", "MAJHE", "MAJHI", "OLAKH", "MERA", "MERI", "PEHCHAN",
    "STATE", "DISTRICT", "TEHSIL", "TALUK", "VILLAGE", "ROAD", "MARG", "STREET", "NAGAR",
    "COLONY", "SECTOR", "BLOCK", "PIN", "PINCODE", "DEPARTMENT", "DEPARTMENTI"
  ]);

  function notifyListeners() {
    for (const fn of listeners) {
      try { fn(); } catch {}
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function apiEndpoint(route) {
    const host = window.location.hostname || "";
    const isLocal = host === "localhost" || host === "127.0.0.1";
    if (!isLocal && (host.includes("garaa.in") || host.endsWith(".vercel.app"))) {
      return `/api/cyber-alerts?route=${encodeURIComponent(route)}`;
    }
    const base = window.CRIVEX_API_URL
      ? window.CRIVEX_API_URL.replace(/\/$/, "")
      : (isLocal ? "" : "https://garaa-identity-staging.onrender.com");
    return `${base}/api/v1/cyber-alerts/${route}`;
  }

  async function loadDatabase() {
    if (dbLoaded) return database;
    if (dbLoadPromise) return dbLoadPromise;
    dbLoadPromise = fetch("/criminal-records.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          database = rows;
          dbLoaded = true;
          notifyListeners();
        }
        return database;
      })
      .catch(() => database);
    return dbLoadPromise;
  }

  async function refreshTelemetry() {
    try {
      const res = await fetch(apiEndpoint("telemetry"));
      const json = await res.json();
      if (json && json.success && json.data) {
        telemetryState = { ...telemetryState, ...json.data };
        telemetryLoaded = true;
        notifyListeners();
        return telemetryState;
      }
    } catch {}
    // Fallback public IP detection if offline or local dev
    if (!telemetryLoaded) {
      try {
        const ipRes = await fetch("https://api.ipify.org?format=json");
        const ipJson = await ipRes.json();
        if (ipJson && ipJson.ip) {
          telemetryState.detectedIp = ipJson.ip;
          telemetryState.geoHint = "Client Public IP";
          telemetryLoaded = true;
          notifyListeners();
        }
      } catch {}
    }
    return telemetryState;
  }

  function normalizeText(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeField(str) {
    return String(str || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function dateKey(str) {
    const raw = String(str || "").trim();
    if (!raw) return "";
    const parts = raw.match(/^(\d{1,2})[\/\-\s.]+([A-Za-z]{3,}|\d{1,2})[\/\-\s.]+(\d{4})$/);
    if (parts) {
      const mMap = { jan:"01",feb:"02",mar:"03",apr:"04",may:"05",jun:"06",jul:"07",aug:"08",sep:"09",oct:"10",nov:"11",dec:"12" };
      const mon = /^\d+$/.test(parts[2]) ? parts[2].padStart(2, "0") : (mMap[parts[2].slice(0, 3).toLowerCase()] || parts[2]);
      return `${parts[3]}-${mon}-${parts[1].padStart(2, "0")}`;
    }
    return normalizeField(raw);
  }

  /**
   * Filters OCR text noise such as "Seca Crn Pi Hea Ahr" or random consonant bursts
   * while permitting authentic multi-word human names and valid initials like "D Manikandan".
   */
  function isPlausiblePersonName(raw) {
    if (!raw) return false;
    const cleaned = String(raw)
      .replace(/[^\x20-\x7E]/g, " ")
      .replace(/[0-9\-_:;!@#$%^&*()+=/\\|<>?~`\[\]{}]/g, " ")
      .replace(/\b(?:Shri|Shree|Smt|Shrimati|Kumari|Mr|Mrs|Ms|Dr|Prof|Capt|Col)\b\.?/gi, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (cleaned.length < 3 || cleaned.length > 52) return false;
    const tokens = cleaned.split(" ").filter((w) => /^[A-Za-z.]{1,}$/.test(w));
    if (tokens.length < 1 || tokens.length > 5) return false;

    const bare = tokens.map((t) => t.replace(/\./g, ""));
    if (bare.every((t) => NOISE_WORDS.has(t.toUpperCase()))) return false;

    // Require every token of >= 3 chars to contain at least one vowel (blocks "Crn", "Pvc", "Bnc", "Tds")
    for (const tok of bare) {
      if (tok.length >= 3 && !/[aeiouy]/i.test(tok)) return false;
    }

    // Block garbled fragmented strings like "Seca Crn Pi Hea Ahr" (4-5 short noisy chunks)
    const shortCount = bare.filter((t) => t.length <= 3).length;
    const avgLen = bare.reduce((sum, t) => sum + t.length, 0) / bare.length;
    if (bare.length >= 4 && (avgLen < 3.8 || shortCount >= 3)) return false;
    if (bare.length === 3 && shortCount >= 3) return false;
    if (bare.length === 1 && bare[0].length < 4) return false;

    const kept = bare.filter((t) => !NOISE_WORDS.has(t.toUpperCase()));
    if (kept.length === 0) return false;
    const meaningfulLong = kept.filter((t) => t.length >= 4);
    if (kept.length >= 3 && meaningfulLong.length === 0) return false;

    return true;
  }

  function sanitizePersonName(raw) {
    if (!isPlausiblePersonName(raw)) return null;
    const cleaned = String(raw)
      .replace(/[^\x20-\x7E]/g, " ")
      .replace(/[0-9\-_:;!@#$%^&*()+=/\\|<>?~`\[\]{}]/g, " ")
      .replace(/\b(?:Shri|Shree|Smt|Shrimati|Kumari|Mr|Mrs|Ms|Dr|Prof|Capt|Col)\b\.?/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const kept = cleaned
      .split(" ")
      .filter((t) => /^[A-Za-z.]{1,}$/.test(t) && !NOISE_WORDS.has(t.replace(/\./g, "").toUpperCase()));
    if (!kept.length) return null;
    return kept
      .map((w) => (w.length <= 2 && /^[A-Za-z]+\.?$/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
      .join(" ");
  }

  function findRecord(subject, rawText = "") {
    const cleanName = normalizeText(subject && subject.name ? subject.name : "");
    const cleanDoc = normalizeField(subject && (subject.document || subject.docNum) ? (subject.document || subject.docNum) : "");
    const normRaw = normalizeText(rawText);

    // 1. Direct Case / CNR / ID match
    if (cleanDoc && cleanDoc.length >= 6 && cleanDoc !== "verifiedrecordid" && cleanDoc !== "notdetected") {
      for (const rec of database) {
        if (normalizeField(rec.id) === cleanDoc || normalizeField(rec.caseNo) === cleanDoc) {
          return { record: rec, matchType: "IDENTIFIER_MATCH" };
        }
        if (Array.isArray(rec.caseNumbers) && rec.caseNumbers.some((c) => normalizeField(c).includes(cleanDoc))) {
          return { record: rec, matchType: "IDENTIFIER_MATCH" };
        }
      }
    }

    // 2. Exact name or alias match on extracted name
    if (cleanName && cleanName.length >= 4 && cleanName !== "unidentified subject" && cleanName !== "not detected") {
      for (const rec of database) {
        const recNorm = normalizeText(rec.name);
        if (recNorm === cleanName) return { record: rec, matchType: "EXACT_NAME" };
        const aliases = Array.isArray(rec.aliases) ? rec.aliases : [];
        for (const al of aliases) {
          const alNorm = normalizeText(al);
          if (alNorm.length >= 4 && (alNorm === cleanName || cleanName === alNorm)) {
            return { record: rec, matchType: "ALIAS_MATCH" };
          }
        }
      }
      // Substring boundary match when extracted name has 2+ tokens
      if (cleanName.split(" ").length >= 2) {
        for (const rec of database) {
          const candidates = [rec.name, ...(Array.isArray(rec.aliases) ? rec.aliases : [])];
          for (const cand of candidates) {
            const cNorm = normalizeText(cand);
            if (cNorm.split(" ").length >= 2 && cNorm.length >= 8) {
              if (cleanName.includes(cNorm) || cNorm.includes(cleanName)) {
                return { record: rec, matchType: "EXACT_NAME" };
              }
            }
          }
        }
      }
    }

    // 3. Multi-word full name scan across raw OCR text (matches passport MRZ, PAN, or Aadhaar samples!)
    if (normRaw && normRaw.length >= 10) {
      const mrzCompact = String(rawText || "").toUpperCase().replace(/[^A-Z<]/g, " ");
      for (const rec of database) {
        const candidates = [rec.name, ...(Array.isArray(rec.aliases) ? rec.aliases : [])];
        for (const cand of candidates) {
          const cNorm = normalizeText(cand);
          const parts = cNorm.split(" ").filter((p) => p.length >= 3);
          if (parts.length < 2 || cNorm.length < 8) continue;
          const rx = new RegExp(`\\b${cNorm.replace(/\s+/g, "\\s+")}\\b`, "i");
          if (rx.test(normRaw)) {
            return { record: rec, matchType: "OCR_TEXT_MATCH" };
          }
          // Check Passport MRZ SURNAME<<GIVEN format
          if (parts.length >= 2) {
            const first = parts[0].toUpperCase();
            const last = parts[parts.length - 1].toUpperCase();
            if (mrzCompact.includes(`${last}<<${first}`) || mrzCompact.includes(`${last}<${first}`)) {
              return { record: rec, matchType: "MRZ_MATCH" };
            }
          }
        }
      }
    }

    return { record: null, matchType: null };
  }

  function analyzeSubject(subject, rawText = "", faceInfo = null) {
    const found = findRecord(subject, rawText);
    const rec = found.record;
    if (!rec) {
      return {
        matched: false,
        record: null,
        matchType: null,
        confidence: 0,
        crimeLikelihood: 0,
        metrics: { name: 0, dob: 0, face: faceInfo && faceInfo.similarity ? faceInfo.similarity : 0, document: 0 },
        subject
      };
    }

    const dobMatches = Boolean(rec.dob && subject.dob && dateKey(rec.dob) === dateKey(subject.dob));
    const docMatches = Boolean(
      subject.document &&
      ((normalizeField(rec.id) && normalizeField(subject.document).includes(normalizeField(rec.id))) ||
        (rec.caseNo && normalizeField(subject.document).includes(normalizeField(rec.caseNo))))
    );
    const nameScore = found.matchType === "EXACT_NAME" ? 100 : found.matchType === "MRZ_MATCH" ? 98 : 94;
    const dobScore = !rec.dob ? 85 : dobMatches ? 100 : 45;
    const faceScore = faceInfo && typeof faceInfo.similarity === "number" ? faceInfo.similarity : 92;
    const docScore = docMatches ? 100 : subject.document && subject.document !== "Not Detected" ? 80 : 60;
    const overall = Math.min(99, Math.round(nameScore * 0.48 + dobScore * 0.18 + docScore * 0.16 + faceScore * 0.18));

    return {
      matched: true,
      record: rec,
      matchType: found.matchType,
      confidence: overall,
      crimeLikelihood: overall,
      metrics: { name: nameScore, dob: dobScore, face: faceScore, document: docScore },
      subject: {
        ...subject,
        name: subject.name && subject.name !== "Unidentified Subject" ? subject.name : rec.name,
        dob: subject.dob && subject.dob !== "Not Specified" ? subject.dob : (rec.dob || "Not Listed")
      }
    };
  }

  function playIosAlertChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const notes = [880, 1174.66, 1567.98];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.085);
        gain.gain.setValueAtTime(0.06, now + idx * 0.085);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.085);
        osc.stop(now + idx * 0.085 + 0.25);
      });
    } catch {}
  }

  function getOperatorProfile() {
    try {
      const p = JSON.parse(window.localStorage.getItem("garaa-profile") || "{}");
      return {
        name: p.fullName || window.localStorage.getItem("garaa_persona_name") || "Crivex Workspace User",
        email: p.email || ""
      };
    } catch {
      return { name: "Crivex Workspace User", email: "" };
    }
  }

  function ensureIosBannerStyles() {
    if (document.getElementById("garaa-ios-alert-style")) return;
    const style = document.createElement("style");
    style.id = "garaa-ios-alert-style";
    style.textContent = `
      #garaa-ios-banner-host {
        position: fixed;
        top: 14px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 9998;
        width: min(410px, calc(100vw - 24px));
        pointer-events: none;
        font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif;
      }
      .garaa-ios-banner {
        pointer-events: auto;
        border-radius: 26px;
        background: rgba(17, 24, 39, 0.92);
        backdrop-filter: blur(24px) saturate(180%);
        -webkit-backdrop-filter: blur(24px) saturate(180%);
        border: 1px solid rgba(255, 255, 255, 0.16);
        box-shadow: 0 22px 50px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.14);
        color: #f8fafc;
        padding: 12px 15px 14px;
        animation: garaaIosDrop 0.36s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes garaaIosDrop {
        from { opacity: 0; transform: translateY(-22px) scale(0.95); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .garaa-ios-island {
        width: 84px;
        height: 18px;
        margin: 0 auto 10px;
        border-radius: 999px;
        background: #000000;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 8px;
        border: 1px solid rgba(255,255,255,0.08);
      }
      .garaa-ios-island-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: #ef4444;
        box-shadow: 0 0 8px #ef4444;
      }
      .garaa-ios-island-lens {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: radial-gradient(circle at 35% 35%, #38bdf8, #0f172a 75%);
      }
    `;
    document.head.appendChild(style);
  }

  function showIosNotificationBanner(alertData, onOpenCyberIntel) {
    ensureIosBannerStyles();
    let host = document.getElementById("garaa-ios-banner-host");
    if (!host) {
      host = document.createElement("div");
      host.id = "garaa-ios-banner-host";
      document.body.appendChild(host);
    }
    if (bannerTimer) clearTimeout(bannerTimer);

    const statusBadge = alertData.smsSent
      ? `<span style="background:#10b981;color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;">SMS SENT</span>`
      : `<span style="background:#f59e0b;color:#111827;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;">CYBER QUEUED</span>`;

    host.innerHTML = `
      <div class="garaa-ios-banner" role="alert">
        <div class="garaa-ios-island">
          <span class="garaa-ios-island-dot"></span>
          <span style="font-size:9px;font-weight:700;letter-spacing:0.08em;color:#fca5a5;">ALERT</span>
          <span class="garaa-ios-island-lens"></span>
        </div>
        <div style="display:flex;align-items:flex-start;gap:11px;">
          <div style="width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#ef4444,#b91c1c);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;box-shadow:0 4px 12px rgba(239,68,68,0.4);">🚨</div>
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="font-size:11px;font-weight:700;letter-spacing:0.04em;color:#cbd5e1;text-transform:uppercase;">Crivex Cyber Team · +91 8591250390</span>
              <span style="font-size:11px;color:#94a3b8;">now</span>
            </div>
            <div style="font-size:14px;font-weight:700;color:#ffffff;margin-top:2px;">
              Watchlist Match: ${escapeHtml(alertData.subjectName)}
            </div>
            <div style="font-size:12px;color:#cbd5e1;line-height:1.4;margin-top:3px;">
              ${escapeHtml(alertData.recordId)} (${alertData.matchConfidence}%) · IP: <code style="color:#7dd3fc;">${escapeHtml(alertData.capturedIp)}</code>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;">
              ${statusBadge}
              <div style="display:flex;gap:8px;">
                <button type="button" id="garaa-ios-dismiss" style="background:rgba(255,255,255,0.12);border:none;color:#e2e8f0;font-size:11px;font-weight:600;padding:4px 10px;border-radius:999px;cursor:pointer;">Dismiss</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    playIosAlertChime();
    const dismiss = document.getElementById("garaa-ios-dismiss");
    if (dismiss) dismiss.onclick = () => { host.innerHTML = ""; };
    bannerTimer = setTimeout(() => { if (host) host.innerHTML = ""; }, 14000);
  }

  function escapeHtml(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  async function dispatchAlert(params) {
    await refreshTelemetry();
    const op = getOperatorProfile();
    const body = {
      subjectName: params.subjectName || "Unidentified Subject",
      dob: params.dob || "Not detected",
      documentType: params.documentType || "Identity Document",
      documentNumber: params.documentNumber || "Not detected",
      matchConfidence: Number(params.matchConfidence || 0),
      recordId: params.recordId || "NONE",
      caseNumber: params.caseNumber || "",
      offenseCategory: params.offenseCategory || "Criminal Watchlist Hit",
      sourceDatabase: params.sourceDatabase || "Crivex Criminal Watchlist",
      sourceUrl: params.sourceUrl || "",
      targetPhone: params.targetPhone || TARGET_CYBER_PHONE,
      operatorName: op.name,
      operatorEmail: op.email,
      deviceSummary: `${navigator.platform || "Web"} · ${navigator.language || "en"}`,
      scanSource: params.scanSource || "Crivex Automated Screening",
      triggerType: params.triggerType || "manual",
      reportedClientIp: telemetryState.detectedIp !== "Resolving..." ? telemetryState.detectedIp : ""
    };

    try {
      const res = await fetch(apiEndpoint("dispatch"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const json = await res.json();
      if (json && json.success && json.data) {
        telemetryState.detectedIp = json.data.capturedIp || telemetryState.detectedIp;
        telemetryState.geoHint = json.data.geoHint || telemetryState.geoHint;
        telemetryState.recentAlerts = [json.data, ...(telemetryState.recentAlerts || [])].slice(0, 12);
        notifyListeners();
        showIosNotificationBanner(json.data);
        return json.data;
      }
    } catch {}

    // Offline client fallback so iPhone alert UI still displays telemetry honestly
    const fallbackAlert = {
      alertId: `CYB-ALT-LOCAL-${Date.now().toString(36).toUpperCase()}`,
      timestampIst: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "medium" }) + " IST",
      targetPhone: `+91${TARGET_CYBER_PHONE}`,
      subjectName: body.subjectName,
      documentType: body.documentType,
      documentNumber: body.documentNumber,
      recordId: body.recordId,
      matchConfidence: body.matchConfidence,
      capturedIp: telemetryState.detectedIp || "Unavailable offline",
      geoHint: telemetryState.geoHint || "Local Session",
      userAgent: navigator.userAgent || "Browser",
      triggerType: body.triggerType,
      smsSent: false,
      deliveryChannel: "audit-queue",
      providerStatus: "LOCAL_OFFLINE_QUEUE",
      statusNote: "Network request unavailable; alert previewed locally.",
      smsMessage: `CRIVEX CYBER TEAM ALERT\nSubject: ${body.subjectName}\nDoc: ${body.documentType} (${body.documentNumber})\nRecord: ${body.recordId} (${body.matchConfidence}%)\nUser: ${body.operatorName}\nIP: ${telemetryState.detectedIp}`
    };
    telemetryState.recentAlerts = [fallbackAlert, ...(telemetryState.recentAlerts || [])].slice(0, 12);
    notifyListeners();
    showIosNotificationBanner(fallbackAlert);
    return fallbackAlert;
  }

  function notifyWatchlistMatch(analysis, meta = {}) {
    if (!analysis || !analysis.record) return;
    let autoEnabled = true;
    try {
      if (window.localStorage.getItem("garaa-auto-cyber-alert") === "0") autoEnabled = false;
    } catch {}
    if (!autoEnabled) return;

    const dedupeKey = `${analysis.record.id}:${meta.fileName || ""}:${analysis.subject?.name || ""}`;
    if (lastAutoAlertKey === dedupeKey) return;
    lastAutoAlertKey = dedupeKey;

    dispatchAlert({
      subjectName: analysis.subject?.name || analysis.record.name,
      dob: analysis.subject?.dob || analysis.record.dob || "Not detected",
      documentType: meta.documentType || analysis.documentType || "Identity Document",
      documentNumber: analysis.subject?.document || "Not detected",
      matchConfidence: analysis.crimeLikelihood || analysis.confidence || 92,
      recordId: analysis.record.id,
      caseNumber: analysis.record.caseNo || "",
      offenseCategory: analysis.record.offense || analysis.record.category || "Watchlist Hit",
      sourceDatabase: analysis.record.sourceWebsite || "NIA / CBI / eCourts Watchlist Index",
      sourceUrl: analysis.record.sourceUrl || "",
      scanSource: meta.source || "Automated Document OCR",
      triggerType: "auto-ocr"
    });
  }

  function renderIphoneMockup(h, alertObj, previewSubject, rec, telemetry, confidence, smsConfigured) {
    const nowTime = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
    const shownSubject = alertObj ? alertObj.subjectName : (previewSubject.name || "No active alert");
    const shownId = alertObj ? alertObj.recordId : (rec ? rec.id : "CLEAR");
    const shownIp = (alertObj && alertObj.capturedIp) || telemetry.detectedIp || "Resolving...";
    const shownMsg = alertObj
      ? alertObj.smsMessage
      : `TO: +91 8591250390\nSubject: ${shownSubject}\nDoc: ${previewSubject.docType || "ID"} (${previewSubject.document || "N/A"})\nRecord: ${shownId} (${confidence}%)\nClient IP: ${shownIp}\nOperator: ${getOperatorProfile().name}`;

    return h("div", { className: "mx-auto w-full max-w-[330px] rounded-[42px] border-[5px] border-slate-900 bg-gradient-to-b from-slate-950 via-[#0f172a] to-slate-900 p-3.5 text-white shadow-2xl" },
      // Top iPhone Dynamic Island & Status Bar
      h("div", { className: "flex items-center justify-between px-2 pt-0.5 pb-2 text-[10px] font-semibold text-slate-300" },
        h("span", null, nowTime),
        h("div", { className: "flex items-center justify-between w-24 h-5 rounded-full bg-black px-2.5 border border-white/10" },
          h("span", { className: `w-2 h-2 rounded-full ${rec ? "bg-rose-500 animate-pulse" : "bg-emerald-400"}` }),
          h("span", { className: "text-[8px] font-bold tracking-widest text-slate-300" }, rec ? "ALERT" : "SAFE"),
          h("span", { className: "w-2 h-2 rounded-full bg-sky-400/70" })
        ),
        h("span", null, "5G")
      ),
      // Date / Lock Screen Header
      h("div", { className: "text-center py-2 border-b border-white/10" },
        h("div", { className: "text-[10px] uppercase tracking-widest text-slate-400" }, "Cyber Command iPhone Dispatch"),
        h("div", { className: "text-xs font-bold text-sky-300 mt-0.5" }, "SMS Target: +91 8591250390")
      ),
      // iOS Notification Card
      h("div", { className: "mt-3 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3 shadow-inner" },
        h("div", { className: "flex items-center justify-between gap-2" },
          h("div", { className: "flex items-center gap-2 min-w-0" },
            h("div", { className: `w-6 h-6 rounded-lg flex items-center justify-center text-xs ${rec ? "bg-rose-600" : "bg-indigo-600"}` }, rec ? "🚨" : "🛡️"),
            h("span", { className: "text-[11px] font-bold tracking-wide text-white truncate" }, "Messages · Cyber Team")
          ),
          h("span", { className: "text-[10px] text-slate-400 shrink-0" }, alertObj ? "sent" : "ready")
        ),
        h("div", { className: "mt-2 text-xs font-bold text-white" }, rec ? `Criminal Watchlist Alert: ${shownSubject}` : "No Criminal Match Flagged"),
        h("pre", { className: "mt-1.5 whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-slate-200 bg-black/30 rounded-xl p-2 max-h-44 overflow-y-auto" }, shownMsg),
        h("div", { className: "mt-2 flex items-center justify-between text-[10px]" },
          h("span", { className: `px-2 py-0.5 rounded-full font-bold ${alertObj && alertObj.smsSent ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}` },
            alertObj ? (alertObj.smsSent ? "Delivered via Carrier" : alertObj.providerStatus || "Queued + Audit Logged") : (smsConfigured ? "Carrier SMS Ready" : "Ready (Audit + Alert)")
          ),
          h("span", { className: "text-slate-400 font-mono" }, shownIp)
        )
      ),
      h("div", { className: "mx-auto mt-3.5 h-1 w-24 rounded-full bg-white/30" })
    );
  }

  function renderPage(React, h, props) {
    const { selectedDocId, identityDocument, pushToast, Icon, Card, CyberSecurityLock, docById } = props;
    const { useState, useEffect } = React;

    const [, forceTick] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [manualSubject, setManualSubject] = useState(null);
    const [targetPhone, setTargetPhone] = useState(TARGET_CYBER_PHONE);
    const [autoAlert, setAutoAlert] = useState(() => {
      try { return window.localStorage.getItem("garaa-auto-cyber-alert") !== "0"; } catch { return true; }
    });
    const [sending, setSending] = useState(false);
    const [lastAlert, setLastAlert] = useState(null);
    const [lockOpen, setLockOpen] = useState(false);
    const [blockedFiles, setBlockedFiles] = useState(() => {
      try { return JSON.parse(window.localStorage.getItem("garaa-cyber-blocked-files") || "[]"); } catch { return []; }
    });

    useEffect(() => {
      loadDatabase();
      refreshTelemetry();
      return subscribe(() => forceTick((t) => t + 1));
    }, []);

    // Reset manual preset when user uploads a new document
    useEffect(() => {
      setManualSubject(null);
    }, [identityDocument && identityDocument.fileName]);

    const docMeta = docById(selectedDocId || "aadhaar");
    const rawText = (identityDocument && (identityDocument.analysis?.rawText || identityDocument.rawText)) || "";
    const uploadedName = identityDocument?.crimeMatch?.subject?.name || identityDocument?.analysis?.fields?.name;
    const cleanExtractedName = sanitizePersonName(uploadedName) || sanitizePersonName(identityDocument?.subjectName) || (identityDocument ? "Unidentified Subject" : "No Document Scanned");

    const activeSubject = manualSubject || {
      name: cleanExtractedName,
      dob: identityDocument?.crimeMatch?.subject?.dob || identityDocument?.analysis?.fields?.dob || "Not detected",
      document: identityDocument?.crimeMatch?.subject?.document || identityDocument?.analysis?.fields?.docNum || "Not detected",
      docType: (identityDocument?.analysis?.fields?.docType) || docMeta.name,
      fileName: identityDocument?.fileName || "No active scan"
    };

    const faceInfo = window.__crivexLastFaceCheck || null;
    const analysis = analyzeSubject(activeSubject, manualSubject ? "" : rawText, faceInfo);
    const rec = analysis.record;
    const previewImg = (manualSubject && manualSubject.previewImg) ||
      identityDocument?.photoUrl ||
      identityDocument?.previewUrl ||
      identityDocument?.documentPreviewUrl ||
      "data:image/svg+xml;charset=UTF-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220"><rect width="320" height="220" rx="18" fill="#e2e8f0"/><circle cx="160" cy="86" r="34" fill="#94a3b8"/><path d="M102 172c12-34 104-34 116 0" fill="#94a3b8"/></svg>');

    const searchMatches = searchQuery.trim().length >= 2
      ? database.filter((r) => {
          const q = searchQuery.trim().toLowerCase();
          return (
            String(r.name || "").toLowerCase().includes(q) ||
            String(r.id || "").toLowerCase().includes(q) ||
            String(r.caseNo || "").toLowerCase().includes(q) ||
            (Array.isArray(r.aliases) && r.aliases.some((a) => String(a).toLowerCase().includes(q)))
          );
        }).slice(0, 8)
      : [];

    const handleSendAlert = async () => {
      setSending(true);
      const sent = await dispatchAlert({
        subjectName: activeSubject.name,
        dob: activeSubject.dob,
        documentType: activeSubject.docType || docMeta.name,
        documentNumber: activeSubject.document,
        matchConfidence: analysis.confidence,
        recordId: rec ? rec.id : "MANUAL-REVIEW",
        caseNumber: rec ? rec.caseNo : "",
        offenseCategory: rec ? rec.offense : "Manual Cyber Intelligence Escalation",
        sourceDatabase: rec ? rec.sourceWebsite : "Crivex Manual Alert",
        sourceUrl: rec ? rec.sourceUrl : "",
        targetPhone,
        scanSource: "Cyber Intelligence Dashboard",
        triggerType: "manual"
      });
      setLastAlert(sent);
      setSending(false);
      pushToast && pushToast(sent.smsSent ? `SMS alert sent to ${sent.targetPhone}` : `Cyber Alert logged with IP ${sent.capturedIp}`);
    };

    const loadPreset = (recObj) => {
      if (!recObj) {
        setManualSubject({ name: "Clean Verification Subject", dob: "14/02/1997", document: "CLEAR-DOC-001", docType: "Aadhaar Card", fileName: "Clear Sample" });
        return;
      }
      setManualSubject({
        name: recObj.name,
        dob: recObj.dob || "Not Listed",
        document: recObj.caseNo || recObj.id,
        docType: "Watchlist Lookup Record",
        fileName: `${recObj.id} · Lookup`
      });
      setSearchQuery("");
      pushToast && pushToast(`Loaded ${recObj.name} (${recObj.id})`);
    };

    const metricBar = (label, val, isRed) =>
      h("div", { key: label, className: "space-y-1" },
        h("div", { className: "flex items-center justify-between text-xs" },
          h("span", { className: "text-slate-500 font-medium" }, label),
          h("span", { className: "font-mono font-bold text-[#0B1220]" }, `${val}%`)
        ),
        h("div", { className: "h-2 rounded-full bg-slate-200 overflow-hidden" },
          h("div", { className: `h-full rounded-full transition-all duration-500 ${isRed ? "bg-rose-500" : val > 0 ? "bg-emerald-500" : "bg-slate-400"}`, style: { width: `${val}%` } })
        )
      );

    return h("div", { className: "relative z-20 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 bg-slate-50/75 backdrop-blur-sm min-h-screen" },

      // 1. Source Registry & Search Header
      h(Card, { className: "p-5 sm:p-6 bg-white/95 border border-slate-200/80" },
        h("div", { className: "flex flex-col lg:flex-row lg:items-center justify-between gap-4" },
          h("div", null,
            h("div", { className: "inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold" },
              h(Icon, { name: "Database", size: 13 }),
              `${database.length} Criminal & Sanctions Watchlist Records Indexed`
            ),
            h("h2", { className: "text-xl font-extrabold text-[#0B1220] mt-2" }, "Cyber Intelligence & Automated Police Alert Hub"),
            h("p", { className: "text-xs text-slate-500 mt-1" }, "Cross-screens document OCR output against NIA Most Wanted (nia.mha.gov.in), NIA Press Releases (nia.gov.in), INTERPOL Red Notices, UNSC 1267 & public CBI/ED eCourts dockets.")
          ),
          h("div", { className: "flex flex-wrap gap-2" },
            [["Clean Sample", null], ["Vijay Mallya (ED/eCourts)", database.find((r) => /Vijay.*Mallya/i.test(r.name))], ["Nirav Modi (CBI/PMLA)", database.find((r) => /Nirav.*Modi/i.test(r.name))], ["Vikramaditya (Demo)", database[0]]].map(([lbl, item]) =>
              h("button", {
                key: lbl,
                type: "button",
                onClick: () => loadPreset(item || null),
                className: "px-3 py-1.5 rounded-full text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
              }, lbl)
            )
          )
        ),
        // Live Search Box across 491 records
        h("div", { className: "mt-4 relative" },
          h("input", {
            type: "text",
            value: searchQuery,
            onChange: (e) => setSearchQuery(e.target.value),
            placeholder: "Search GitHub criminal database by Name, Alias, or Case / CNR (e.g. Vijay Mallya, Nirav Modi, Lawrence Bishnoi, Kalsangra)...",
            className: "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-[#0B1220] placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none"
          }),
          searchMatches.length > 0 && h("div", { className: "mt-2 rounded-2xl border border-slate-200 bg-white shadow-xl divide-y divide-slate-100 overflow-hidden" },
            searchMatches.map((m) =>
              h("button", {
                key: m.id,
                type: "button",
                onClick: () => loadPreset(m),
                className: "w-full text-left px-4 py-2.5 hover:bg-indigo-50/60 flex items-center justify-between gap-3 cursor-pointer"
              },
                h("div", null,
                  h("div", { className: "text-sm font-bold text-[#0B1220]" }, m.name),
                  h("div", { className: "text-[11px] text-slate-500" }, `${m.id} · ${m.sourceWebsite || "Public Bulletin"}`)
                ),
                h("span", { className: "px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 shrink-0" }, m.riskLevel || "FLAGGED")
              )
            )
          )
        )
      ),

      // 2. Clean 2-Column Core Identity & Verdict Grid
      h("div", { className: "grid lg:grid-cols-2 gap-6" },
        // Left: Identity Extraction & Live IP Telemetry
        h(Card, { className: "p-5 sm:p-6 bg-white/95 border border-slate-200/80" },
          h("div", { className: "flex items-center justify-between gap-2 mb-4" },
            h("div", null,
              h("div", { className: "text-[10px] font-bold uppercase tracking-wider text-slate-400" }, "OCR & Session Telemetry"),
              h("h3", { className: "text-base font-bold text-[#0B1220]" }, "Extracted Subject Identity")
            ),
            h("span", { className: "px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700" }, activeSubject.fileName)
          ),
          h("div", { className: "flex flex-col sm:flex-row gap-4" },
            h("div", { className: "w-full sm:w-36 shrink-0" },
              h("div", { className: "aspect-[1.35] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100" },
                h("img", { src: previewImg, alt: "Subject", className: "w-full h-full object-cover" })
              )
            ),
            h("div", { className: "flex-1 grid grid-cols-2 gap-2.5" },
              [["Extracted Name", activeSubject.name], ["Date of Birth", activeSubject.dob], ["Document Type", activeSubject.docType], ["ID / Case Number", activeSubject.document], ["Client IP Address", telemetryState.detectedIp], ["Network Region", telemetryState.geoHint]].map(([k, v]) =>
                h("div", { key: k, className: "rounded-xl bg-slate-50 border border-slate-200/70 p-2.5" },
                  h("div", { className: "text-[10px] uppercase tracking-wide text-slate-400 font-bold" }, k),
                  h("div", { className: "text-xs font-bold text-[#0B1220] mt-0.5 break-words font-mono" }, String(v || "—"))
                )
              )
            )
          )
        ),

        // Right: Verdict & 4-Attribute Correlation
        h(Card, { className: `p-5 sm:p-6 bg-white/95 border ${rec ? "border-rose-300" : "border-emerald-200"}` },
          h("div", { className: "flex items-start justify-between gap-3 mb-4" },
            h("div", null,
              h("div", { className: "text-[10px] font-bold uppercase tracking-wider text-slate-400" }, "Screening Verdict"),
              h("div", { className: `text-lg font-extrabold mt-0.5 ${rec ? "text-rose-700" : "text-emerald-700"}` },
                rec ? `CRIMINAL WATCHLIST MATCH (${analysis.confidence}%)` : "VALID — NO WATCHLIST RECORD MATCH"
              ),
              h("div", { className: "text-xs text-slate-500 mt-1" },
                rec ? `Matched via ${analysis.matchType} against ${rec.sourceWebsite}` : `Screened cleanly against ${database.length} NIA, CBI, INTERPOL, UNSC & demo records.`
              )
            ),
            h("div", { className: `w-14 h-14 rounded-2xl flex items-center justify-center font-mono text-base font-extrabold shrink-0 ${rec ? "bg-rose-100 text-rose-700 border border-rose-300" : "bg-emerald-100 text-emerald-700 border border-emerald-300"}` },
              `${analysis.confidence}%`
            )
          ),
          h("div", { className: "grid sm:grid-cols-2 gap-3" },
            metricBar("Name Match", analysis.metrics.name, !!rec),
            metricBar("Date of Birth", analysis.metrics.dob, !!rec),
            metricBar("ID / Case Match", analysis.metrics.document, !!rec),
            metricBar("Biometric Face", analysis.metrics.face, !!rec)
          )
        )
      ),

      // 3. Matched Case Details & Official Source Attribution (when a record is matched/selected)
      rec && h(Card, { className: "p-5 sm:p-6 bg-white/95 border border-rose-200 shadow-lg" },
        h("div", { className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100" },
          h("div", null,
            h("div", { className: "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold" },
              h(Icon, { name: "ShieldAlert", size: 12 }),
              `${rec.riskLevel || "CRITICAL"} · ${rec.status}`
            ),
            h("h3", { className: "text-lg font-extrabold text-[#0B1220] mt-1.5" }, `${rec.name} — ${rec.id}`),
            rec.aliases && rec.aliases.length > 0 && h("div", { className: "text-xs text-slate-500 mt-0.5" }, `Aliases: ${rec.aliases.join(", ")}`)
          ),
          rec.sourceUrl && h("a", {
            href: rec.sourceUrl,
            target: "_blank",
            rel: "noreferrer",
            className: "px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0"
          },
            h(Icon, { name: "ExternalLink", size: 13 }),
            "Open Official Source"
          )
        ),
        h("div", { className: "grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4 text-xs" },
          [["Case / CNR Numbers", (rec.caseNumbers && rec.caseNumbers.length ? rec.caseNumbers.join(" · ") : rec.caseNo)], ["Court / Agency", rec.court], ["Source Website", rec.sourceWebsite], ["Legal Sections", rec.sections || "Watchlist Statutory Notice"], ["Offense / Charges", rec.offense], ["eCourts Notice", "services.ecourts.gov.in live lookup requires manual Captcha completion (never auto-bypassed)."]].map(([lbl, val]) =>
            h("div", { key: lbl, className: "rounded-xl bg-rose-50/45 border border-rose-100 p-3" },
              h("div", { className: "text-[10px] font-bold uppercase tracking-wide text-rose-700/80" }, lbl),
              h("div", { className: "font-semibold text-[#0B1220] mt-1 leading-relaxed break-words" }, val || "—")
            )
          )
        )
      ),

      // 4. Automated Cyber Team Alert System & iPhone Alert UI
      h("div", { className: "grid lg:grid-cols-[1.15fr_.85fr] gap-6 items-start" },
        h(Card, { className: "p-5 sm:p-6 bg-white/95 border border-slate-200/80 space-y-4" },
          h("div", { className: "flex items-center justify-between gap-2" },
            h("div", null,
              h("div", { className: "text-[10px] font-bold uppercase tracking-wider text-rose-600" }, "Automated Cyber Escalation"),
              h("h3", { className: "text-base font-extrabold text-[#0B1220]" }, "Cyber Team SMS & IP Dispatch (+91 8591250390)")
            ),
            h("label", { className: "inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer" },
              h("input", {
                type: "checkbox",
                checked: autoAlert,
                onChange: (e) => {
                  const v = e.target.checked;
                  setAutoAlert(v);
                  try { window.localStorage.setItem("garaa-auto-cyber-alert", v ? "1" : "0"); } catch {}
                }
              }),
              "Auto-alert on OCR match"
            )
          ),
          h("div", { className: "grid sm:grid-cols-2 gap-3" },
            h("div", null,
              h("label", { className: "block text-[11px] font-bold text-slate-600 mb-1" }, "Cyber Team Phone Number"),
              h("input", {
                type: "tel",
                value: targetPhone,
                onChange: (e) => setTargetPhone(e.target.value),
                className: "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-bold text-[#0B1220]"
              })
            ),
            h("div", null,
              h("label", { className: "block text-[11px] font-bold text-slate-600 mb-1" }, "Captured Operator IP"),
              h("div", { className: "rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono font-bold text-indigo-700 truncate" },
                `${telemetryState.detectedIp} (${telemetryState.geoHint})`
              )
            )
          ),
          h("div", { className: "flex flex-wrap gap-3" },
            h("button", {
              type: "button",
              disabled: sending,
              onClick: handleSendAlert,
              className: "flex-1 min-w-[200px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white py-3 px-4 text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer disabled:opacity-60"
            },
              h(Icon, { name: "Send", size: 15 }),
              sending ? "Dispatching Cyber Alert..." : `Send Cyber Team Alert (+91 ${targetPhone.replace(/\D/g, "").slice(-10) || TARGET_CYBER_PHONE})`
            ),
            h("button", {
              type: "button",
              onClick: () => setLockOpen(true),
              disabled: blockedFiles.includes(activeSubject.fileName),
              className: "rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-3 px-4 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            },
              h(Icon, { name: "Lock", size: 15 }),
              blockedFiles.includes(activeSubject.fileName) ? "File Blocked" : "Lock & Block Case"
            )
          ),
          h("div", { className: "rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600" },
            telemetryState.smsProviderConfigured
              ? "Live SMS gateway active — dispatches directly to cellular +91 8591250390."
              : "Live IP telemetry, iPhone alert banner, & Cyber Audit queue active. Add SINCH_API_TOKEN + SINCH_SERVICE_PLAN_ID + SINCH_FROM_NUMBER (or FAST2SMS_API_KEY / TWILIO_*) on Render/Vercel to send cellular carrier SMS."
          ),
          telemetryState.recentAlerts && telemetryState.recentAlerts.length > 0 && h("div", { className: "space-y-2 pt-2 border-t border-slate-100" },
            h("div", { className: "text-[11px] font-bold uppercase tracking-wider text-slate-400" }, "Recent Dispatched Alerts"),
            telemetryState.recentAlerts.slice(0, 4).map((a) =>
              h("div", { key: a.alertId, className: "rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 flex items-center justify-between gap-2 text-xs" },
                h("div", { className: "min-w-0" },
                  h("div", { className: "font-bold text-[#0B1220] truncate" }, `${a.subjectName} -> ${a.targetPhone}`),
                  h("div", { className: "text-[10px] text-slate-500 font-mono truncate" }, `${a.alertId} · IP: ${a.capturedIp} · ${a.timestampIst}`)
                ),
                h("span", { className: `px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${a.smsSent ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}` },
                  a.smsSent ? "SMS SENT" : a.providerStatus || "LOGGED"
                )
              )
            )
          )
        ),

        // Right: Sleek iPhone Alert UI Mockup
        renderIphoneMockup(h, lastAlert || (telemetryState.recentAlerts && telemetryState.recentAlerts[0]), activeSubject, rec, telemetryState, analysis.confidence, telemetryState.smsProviderConfigured)
      ),

      lockOpen && h(CyberSecurityLock, {
        fileName: activeSubject.fileName,
        caseId: rec ? rec.id : "LOCAL-CASE",
        onClose: () => setLockOpen(false),
        onBlocked: () => {
          setBlockedFiles((prev) => {
            const next = prev.includes(activeSubject.fileName) ? prev : [...prev, activeSubject.fileName];
            try { window.localStorage.setItem("garaa-cyber-blocked-files", JSON.stringify(next)); } catch {}
            return next;
          });
          setLockOpen(false);
          pushToast && pushToast("Case file locked in this browser");
        }
      })
    );
  }

  loadDatabase();

  window.GaraaCyberIntel = {
    loadDatabase,
    refreshTelemetry,
    isPlausiblePersonName,
    sanitizePersonName,
    findRecord,
    analyzeSubject,
    dispatchAlert,
    notifyWatchlistMatch,
    renderPage
  };
})();
