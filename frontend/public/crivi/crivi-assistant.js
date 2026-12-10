/**
 * Crivi AI — Minimal ChatGPT/Gemini Conversational UI & Siri Voice Pipeline Orchestrator
 * Lazy-loaded only after user interaction or keyboard shortcut.
 */
(() => {
  if (typeof window === "undefined" || window.__criviMounted) return;
  window.__criviMounted = true;

  const P = window.CriviProviders;
  if (!P) return;

  const GREETINGS = {
    en: "Hey! I'm Crivi, your intelligent verification assistant. How can I help you today?",
    hi: "नमस्ते! मैं क्रिवी हूँ, आपकी इंटेलिजेंट वेरिफिकेशन असिस्टेंट। आज मैं आपकी क्या मदद कर सकती हूँ?",
    mr: "नमस्कार! मी क्रिव्ही आहे, तुमची इंटेलिजंट पडताळणी सहाय्यक. आज मी तुम्हाला कशी मदत करू शकते?"
  };

  const ICONS = {
    mic: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
    stop: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    send: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>',
    close: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    moon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    power: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" x2="12" y1="2" y2="12"/></svg>',
    volOn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',
    volOff: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>'
  };

  function sttLocaleFor(langChoice) {
    if (langChoice === "hi") return "hi-IN";
    if (langChoice === "mr") return "mr-IN";
    if (langChoice === "en") return "en-IN";
    try {
      const siteLang = localStorage.getItem("garaa-language");
      if (siteLang === "hi") return "hi-IN";
      if (siteLang === "mr") return "mr-IN";
    } catch {}
    return "en-IN";
  }

  function detectLangQuick(text, choice) {
    const clean = String(text || "");
    if (/\bmarathi\b|(?:मराठीत|मराठी\s*मध्ये|मराठी)/i.test(clean)) return "mr";
    if (/\b(?:hindi|hindee|hinglish)\b|(?:हिंदी|हिन्दी)/i.test(clean)) return "hi";
    if (choice === "en" || choice === "hi" || choice === "mr") return choice;
    if (/[\u0900-\u097F]/.test(clean)) {
      return /(माझ[ाेीय]|तुम्ही|दस्तऐवज|तपासा|अहवाल|ओळख|मागे|काय|कसे|आहे|मदत|डॅशबोर्ड|उघडा|पडताळणी|समजाव[ूा])/.test(clean) ? "mr" : "hi";
    }
    if (/\b(?:kase|kasa|kay|majha|samjava|sanga|dakhva|madhe)\b/i.test(clean)) return "mr";
    if (/\b(?:samjhao|batao|kaise|kya|mera|mein|kholo|hai)\b/i.test(clean)) return "hi";
    try {
      const siteLang = localStorage.getItem("garaa-language");
      if (siteLang === "hi" || siteLang === "mr") return siteLang;
    } catch {}
    return "en";
  }

  function pickLocalMsg(lang, en, hi, mr) {
    if (lang === "hi") return hi;
    if (lang === "mr") return mr;
    return en;
  }

  function runOfflineLocalFallback(utterance, lang, ctx) {
    const q = String(utterance || "").toLowerCase();
    const active = ctx && ctx.activeResultSummary;
    const stats = ctx && ctx.sessionStats;
    if (/(?:stop\s+crivi|go\s+to\s+sleep|close\s+assistant|बंद|थांब|झोप)/i.test(q)) {
      return { reply: pickLocalMsg(lang, "Going to sleep now.", "मैं अभी स्लीप मोड में जा रही हूँ।", "मी आता स्लीप मोडमध्ये जात आहे."), action: { type: "SLEEP" }, language: lang };
    }
    const hasExplicitNav = /(?:^|\b)(?:open|go\s+to|navigate|launch|switch\s+to|take\s+me\s+to|खोलो|खोलिए|उघडा)\b/i.test(q);
    const isAnalytical = /\?$|^(?:why|how|what|when|which|explain|summar|analy[sz]e|tell\s+me|guide\s+me|is\s+this)\b|\b(?:for\s+hr|risk|suspicious|forgery|tamper|summarize|summary|सारांश|क्यों|कैसे|समझा|समजाव)/i.test(q);
    const navMap = [
      [/dashboard|डैशबोर्ड|डॅशबोर्ड/i, "dashboard", "Opening Dashboard.", "डैशबोर्ड खोल रही हूँ।", "डॅशबोर्ड उघडत आहे."],
      [/verify\s*(?:a\s*)?document|वेरिफाई|तपासा/i, "verify", "Opening Verify Document.", "दस्तावेज़ सत्यापन पेज खोल रही हूँ।", "दस्तऐवज पडताळणी पृष्ठ उघडत आहे."],
      [/smart\s*scan|स्मार्ट/i, "smartscan", "Opening Smart Scan.", "स्मार्ट स्कैन खोल रही हूँ।", "स्मार्ट स्कॅन उघडत आहे."],
      [/identity|face|ओळख|चेहरा/i, "identity", "Opening Identity Check.", "आइडेंटिटी चेक खोल रही हूँ।", "ओळख पडताळणी उघडत आहे."],
      [/history|हिस्ट्री|इतिहास/i, "history", "Opening Verification History.", "वेरिफिकेशन हिस्ट्री खोल रही हूँ।", "पडताळणी इतिहास उघडत आहे."],
      [/report|रिपोर्ट|अहवाल/i, "reports", "Opening Reports.", "रिपोर्ट्स पेज खोल रही हूँ।", "अहवाल पृष्ठ उघडत आहे."],
      [/profile|प्रोफाइल|प्रोफाईल/i, "settings", "Opening Profile & Settings.", "प्रोफाइल खोल रही हूँ।", "प्रोफाईल उघडत आहे."],
      [/cyber/i, "cyberintel", "Opening Cyber Intelligence.", "साइबर इंटेलिजेंस खोल रही हूँ।", "सायबर इंटेलिजन्स उघडत आहे."]
    ];
    if (!isAnalytical || hasExplicitNav) {
      for (const [rx, view, en, hi, mr] of navMap) {
        if (rx.test(q)) return { reply: pickLocalMsg(lang, en, hi, mr), action: { type: "NAVIGATE", targetView: view }, language: lang };
      }
      if (/go\s+back|वापस|मागे/i.test(q)) {
        return { reply: pickLocalMsg(lang, "Going back.", "वापस जा रही हूँ।", "मागे जात आहे."), action: { type: "GO_BACK" }, language: lang };
      }
    }
    if (/(?:summar[iy]|hr\b|human\s*resource|recruiter|employ|executiv|सारांश|एचआर|अहवाल\s*सारांश)/i.test(q)) {
      if (active && (active.status || active.detectedType)) {
        const reasons = [...(active.issueTitles || []), ...(active.whySummary || [])].slice(0, 2).join("; ");
        return {
          reply: pickLocalMsg(
            lang,
            `HR Report Summary: ${active.detectedType || "Document"} is ${active.verdict || active.status}${active.riskLevel ? ` (Risk: ${active.riskLevel})` : ""}${typeof active.confidence === "number" ? ` at ${active.confidence}% confidence` : ""}.${reasons ? ` Findings: ${reasons}.` : ""}${stats && stats.historyCount ? ` Session batch: ${stats.historyCount} scans (${stats.verifiedCount || 0} verified, ${stats.flaggedCount || 0} flagged).` : ""}`,
            `एचआर रिपोर्ट सारांश: ${active.detectedType || "दस्तावेज़"} की स्थिति "${active.verdict || active.status}" है।${reasons ? ` मुख्य बिंदु: ${reasons}।` : ""}`,
            `HR अहवाल सारांश: ${active.detectedType || "दस्तऐवज"} स्थिती "${active.verdict || active.status}" आहे.${reasons ? ` मुद्दे: ${reasons}.` : ""}`
          ),
          action: { type: "NONE" },
          language: lang
        };
      }
      if (stats && stats.historyCount > 0) {
        return {
          reply: pickLocalMsg(lang, `HR Session Summary: ${stats.historyCount} scan(s) completed (${stats.verifiedCount || 0} verified, ${stats.flaggedCount || 0} flagged).`, `एचआर सेशन सारांश: ${stats.historyCount} जांच पूरी हुईं (${stats.verifiedCount || 0} वेरिफाइड, ${stats.flaggedCount || 0} फ़्लैग्ड)।`, `HR सेशन सारांश: ${stats.historyCount} तपासण्या पूर्ण (${stats.verifiedCount || 0} सत्यापित, ${stats.flaggedCount || 0} फ्लॅग्ड).`),
          action: { type: "NONE" },
          language: lang
        };
      }
      return {
        reply: pickLocalMsg(lang, "No document scan is active yet to summarize for HR. Scan a document in Smart Scan or Verify Document first.", "सारांश के लिए अभी कोई सक्रिय स्कैन नहीं है। पहले दस्तावेज़ स्कैन करें।", "सारांशासाठी अद्याप कोणताही सक्रिय स्कॅन नाही. प्रथम दस्तऐवज स्कॅन करा."),
        action: { type: "NONE" },
        language: lang
      };
    }
    if (/(?:suspicious|forgery|forged|tamper|fake|risk|flag|mismatch|inconsisten|next\s*step|analy[sz]e|संदिग्ध|नकली|छेड़छाड़|जोखिम|संशयास्पद|बनावट|धोका)/i.test(q)) {
      if (active && (active.issueTitles?.length || active.whySummary?.length || active.status)) {
        const reasons = [...(active.issueTitles || []), ...(active.whySummary || [])].slice(0, 3).join("; ");
        return {
          reply: pickLocalMsg(
            lang,
            `Risk & Document Analysis: ${active.detectedType || "Document"} is "${active.verdict || active.status}"${active.riskLevel ? ` (Risk: ${active.riskLevel})` : ""}. Findings: ${reasons || "Review formatting & clarity."} Next: verify original copy, run live Identity Check, and route flagged cases to human review.`,
            `दस्तावेज़ व जोखिम विश्लेषण: ${active.detectedType || "दस्तावेज़"} की स्थिति "${active.verdict || active.status}" है। बिंदु: ${reasons || "फ़ॉर्मेट जांचें।"} अगला कदम: मूल दस्तावेज़ की पुष्टि और लाइव आइडेंटिटी चेक करें।`,
            `दस्तऐवज व धोका विश्लेषण: ${active.detectedType || "दस्तऐवज"} स्थिती "${active.verdict || active.status}" आहे. मुद्दे: ${reasons || "रचना तपासा."} पुढे: मूळ दस्तऐवज व लाइव्ह ओळख तपासा.`
          ),
          action: { type: "NONE" },
          language: lang
        };
      }
    }
    if (/(?:dpdp|privacy|consent|कानून|गोपनीयता|सहमति|कायदा|संमती)/i.test(q)) {
      return {
        reply: pickLocalMsg(lang, "General legal info (not legal advice): Under DPDP Act 2023, processing identity data requires clear notice and user consent. Crivex runs face checks locally in-browser.", "सामान्य कानूनी जानकारी (कानूनी सलाह नहीं): DPDP अधिनियम 2023 के तहत व्यक्तिगत डेटा के लिए स्पष्ट सूचना और सहमति आवश्यक है। क्रिवेक्स में फेस जांच ब्राउज़र में होती है।", "सामान्य कायदेशीर माहिती (कायदेशीर सल्ला नाही): DPDP कायदा २०२३ अंतर्गत वैयक्तिक माहितीसाठी स्पष्ट सूचना व संमती आवश्यक असते. क्रिव्हेक्समध्ये चेहरा जुळवणी ब्राउझरमध्ये होते."),
        action: { type: "NONE" },
        language: lang
      };
    }
    if (/(?:guide\s*me|step\s*by\s*step|how\s+does.*verification|ocr|upload|कैसे|कसे|kaise|kase)/i.test(q)) {
      return {
        reply: pickLocalMsg(lang, "Step-by-step: 1) Upload a sharp document in Smart Scan or Verify Document. 2) Review OCR fields, heading typography, and tamper checks. 3) Match live face + liveness in Identity Check. 4) Ask for an HR summary and export from Reports.", "क्रमबद्ध प्रक्रिया: 1) साफ़ दस्तावेज़ अपलोड करें। 2) OCR व हेडिंग जांच देखें। 3) लाइव आइडेंटिटी चेक करें। 4) मुझसे HR सारांश पूछें और रिपोर्ट डाउनलोड करें।", "टप्प्याटप्प्याने प्रक्रिया: १) स्पष्ट दस्तऐवज अपलोड करा. २) OCR व रचना तपासा. ३) लाइव्ह ओळख पडताळणी करा. ४) HR सारांश विचारा आणि अहवाल डाउनलोड करा."),
        action: { type: "NONE" },
        language: lang
      };
    }
    if (/(?:explain|समझा|समजाव|ye\s+page|ha\s+page|what\s+is\s+this)/i.test(q)) {
      return {
        reply: pickLocalMsg(lang, `You are on ${ctx.pageTitle || ctx.pageId}. Ask me to analyze risks, summarize reports for HR, or guide verification.`, `आप अभी ${ctx.pageTitle || ctx.pageId} पेज पर हैं। आप मुझसे दस्तावेज़ का जोखिम समझने, HR सारांश पाने या रिपोर्ट खोलने के लिए कह सकते हैं।`, `तुम्ही सध्या ${ctx.pageTitle || ctx.pageId} पृष्ठावर आहात. तुम्ही मला धोका विश्लेषण, HR सारांश किंवा दस्तऐवज पडताळणीबद्दल विचारू शकता.`),
        action: { type: "NONE" },
        language: lang
      };
    }
    return {
      reply: pickLocalMsg(lang, `I'm Crivi on ${ctx.pageTitle || ctx.pageId}. Ask me to analyze suspicious documents, assess fraud risk, summarize reports for HR, or explain DPDP privacy.`, `मैं क्रिवी हूँ (${ctx.pageTitle || ctx.pageId})। आप मुझसे दस्तावेज़ विश्लेषण, जोखिम समीक्षा, HR सारांश या DPDP नियम पूछ सकते हैं।`, `मी क्रिव्ही आहे (${ctx.pageTitle || ctx.pageId}). तुम्ही मला दस्तऐवज विश्लेषण, धोका मूल्यांकन, HR सारांश किंवा DPDP नियम विचारू शकता.`),
      action: { type: "NONE" },
      language: lang
    };
  }

  class CriviController {
    constructor() {
      this.state = "idle"; // idle | listening | processing | speaking | error | sleeping
      this.panelOpen = false;
      this.voiceEnabled = false;
      this.continuousWake = false;
      let savedListenMode = "always";
      let isOff = false;
      try {
        if (localStorage.getItem("crivi-listen-mode") === "wake") savedListenMode = "wake";
        isOff = localStorage.getItem("crivi-powered-off") === "1";
      } catch {}
      this.alwaysListen = savedListenMode === "always";
      this.poweredOff = isOff;
      if (isOff) this.state = "sleeping";
      this.resumeTimer = null;
      this.language = "auto";
      this.transcript = "";
      this.reply = "";
      this.messages = []; // Conversation turns for Gemini/ChatGPT style view
      this.errorMessage = "";
      this.pendingConfirmation = null;
      this.pendingUtterance = "";
      this.micStream = null;
      this.draftText = "";

      this.tts = new P.SpeechSynthesisTtsProvider();
      this.stt = new P.WebSpeechEngine();
      this.porcupine = new P.PorcupineWakeWordAdapter();
      this.api = new P.BackendCriviAiProvider();
      this.visualizer = null;

      this.mountDom();
      this.bindLifecycle();
    }

    pushMessage(role, text) {
      const clean = String(text || "").trim();
      if (!clean) return;
      this.messages.push({ role, text: clean });
      if (this.messages.length > 24) {
        this.messages = this.messages.slice(-24);
      }
    }

    mountDom() {
      let edge = document.getElementById("crivi-edge-glow");
      if (!edge) {
        edge = document.createElement("div");
        edge.id = "crivi-edge-glow";
        edge.setAttribute("aria-hidden", "true");
        document.body.appendChild(edge);
      }
      this.edgeEl = edge;

      let root = document.getElementById("crivi-root");
      if (!root) {
        root = document.createElement("div");
        root.id = "crivi-root";
        root.className = "notranslate";
        root.setAttribute("translate", "no");
        document.body.appendChild(root);
      }
      this.rootEl = root;
      this.render();
    }

    bindLifecycle() {
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && (this.continuousWake || this.alwaysListen)) {
          this.stopMicResources(false);
        } else if (!document.hidden && this.voiceEnabled && this.state !== "sleeping") {
          this.resumeListeningAfterTurn(180);
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && (this.panelOpen || this.state === "speaking")) {
          this.tts.stop();
          if (this.panelOpen) {
            this.panelOpen = false;
            this.setState(this.continuousWake ? "idle" : "sleeping");
          }
        }
      });
    }

    setState(next) {
      this.state = next;
      if (this.edgeEl) {
        this.edgeEl.className = `crivi-state-${next}`;
      }
      if (this.visualizer) {
        this.visualizer.setMode(next);
      }
      this.render();
    }

    stopMicResources(disableContinuous = true) {
      if (this.resumeTimer) {
        clearTimeout(this.resumeTimer);
        this.resumeTimer = null;
      }
      if (disableContinuous) this.continuousWake = false;
      this.stt.stop();
      this.porcupine.stop();
      if (this.visualizer) this.visualizer.detachStream();
      if (this.micStream) {
        try {
          this.micStream.getTracks().forEach((t) => t.stop());
        } catch {}
        this.micStream = null;
      }
    }

    updateInterimUi(text) {
      if (!this.rootEl) return;
      const scroller = this.rootEl.querySelector("[data-crivi-scroll]");
      if (!scroller) return;
      let el = scroller.querySelector(".crivi-msg-user.is-interim");
      if (!text) {
        if (el && el.parentNode) el.parentNode.removeChild(el);
        return;
      }
      if (!el) {
        el = document.createElement("div");
        el.className = "crivi-msg-user is-interim";
        scroller.appendChild(el);
      }
      el.textContent = text;
      scroller.scrollTop = scroller.scrollHeight;
    }

    resumeListeningAfterTurn(delayMs = 460) {
      if (!this.voiceEnabled || this.state === "sleeping" || document.hidden) return;
      if (this.resumeTimer) clearTimeout(this.resumeTimer);
      this.resumeTimer = setTimeout(() => {
        this.resumeTimer = null;
        if (!this.voiceEnabled || this.state === "sleeping" || document.hidden) return;
        if (this.alwaysListen) {
          this.startAlwaysListening();
        } else if (this.continuousWake) {
          this.startWakeWordListening();
          this.setState("idle");
        } else {
          this.setState("idle");
        }
      }, delayMs);
    }

    toggleListenMode() {
      this.alwaysListen = !this.alwaysListen;
      try {
        localStorage.setItem("crivi-listen-mode", this.alwaysListen ? "always" : "wake");
      } catch {}
      if (!this.voiceEnabled) {
        this.render();
        return;
      }
      this.stt.stop();
      if (this.alwaysListen) {
        this.startAlwaysListening();
      } else {
        this.continuousWake = true;
        this.startWakeWordListening();
        this.setState("idle");
      }
    }

    releaseVisualizerMicLock() {
      if (this.visualizer) this.visualizer.detachStream();
      if (this.micStream) {
        try {
          this.micStream.getTracks().forEach((t) => t.stop());
        } catch {}
        this.micStream = null;
      }
    }

    turnCompletelyOff() {
      if (this.resumeTimer) {
        clearTimeout(this.resumeTimer);
        this.resumeTimer = null;
      }
      this.tts.stop();
      this.stopMicResources(true);
      this.voiceEnabled = false;
      this.continuousWake = false;
      this.poweredOff = true;
      this.panelOpen = false;
      this.transcript = "";
      this.pendingConfirmation = null;
      try {
        localStorage.setItem("crivi-powered-off", "1");
        localStorage.removeItem("crivi-handsfree");
      } catch {}
      this.setState("sleeping");
    }

    turnBackOn() {
      this.poweredOff = false;
      try { localStorage.removeItem("crivi-powered-off"); } catch {}
      this.panelOpen = true;
      this.setState("idle");
    }

    async enableVoiceAssistant(autoListenCommand = true) {
      this.poweredOff = false;
      try { localStorage.removeItem("crivi-powered-off"); } catch {}
      const silentResume = autoListenCommand === "resume";
      if (!silentResume) this.panelOpen = true;
      this.errorMessage = "";
      this.tts.unlockAudio();
      try { localStorage.removeItem("crivi-sleeping"); } catch {}

      const finishEnable = () => {
        this.micStream = null;
        this.voiceEnabled = true;
        this.continuousWake = true;
        try { localStorage.setItem("crivi-handsfree", "1"); } catch {}

        // Pre-warm welcome greeting audio silently in background for instant zero-wait wake response
        const warmLang = detectLangQuick("", this.language);
        if (this.tts && typeof this.tts.prefetch === "function") {
          this.tts.prefetch(GREETINGS[warmLang] || GREETINGS.en, warmLang);
        }

        if (this.alwaysListen && (autoListenCommand || silentResume)) {
          this.startAlwaysListening();
        } else if (autoListenCommand && !silentResume) {
          this.captureSpokenCommand();
        } else {
          this.startWakeWordListening();
          this.setState("idle");
        }
      };

      if (silentResume || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (this.stt.isSupported()) {
          finishEnable();
          return;
        }
        if (!silentResume) {
          this.voiceEnabled = false;
          this.errorMessage = "Microphone access is unavailable in this browser. Type your question below.";
          this.setState("error");
        }
        return;
      }
      try {
        // Request & immediately release raw MediaStream after permission check so SpeechRecognition owns the mic cleanly without Windows hardware locks
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        try { stream.getTracks().forEach((t) => t.stop()); } catch {}
        finishEnable();
      } catch (err) {
        this.voiceEnabled = false;
        this.continuousWake = false;
        this.errorMessage =
          err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")
            ? "Microphone access was denied. Enable mic in browser settings or type below."
            : "Could not access microphone. You can continue typing below.";
        this.setState("error");
      }
    }

    startAlwaysListening() {
      if (!this.voiceEnabled || !this.alwaysListen || this.state === "sleeping" || document.hidden) return;
      if (!this.stt.isSupported()) {
        this.errorMessage = "Live speech recognition requires Chrome/Edge. Please type your message below.";
        this.setState("error");
        return;
      }
      this.releaseVisualizerMicLock();
      this.errorMessage = "";
      this.transcript = "";
      this.setState("listening");

      this.stt.startContinuousCommandLoop({
        langCode: sttLocaleFor(this.language),
        isEchoLocked: () => this.tts.isEchoLocked(),
        isLikelyEcho: (t) => this.tts.isLikelyEcho(t),
        onMicContention: () => {
          this.releaseVisualizerMicLock();
        },
        onInterim: (interim) => {
          this.transcript = interim;
          this.updateInterimUi(interim);
        },
        onCommand: ({ command, wakeOnly }) => {
          this.transcript = "";
          this.updateInterimUi("");
          if (wakeOnly) {
            this.handleWakeDetected("");
          } else if (command) {
            this.processUtterance(command, false);
          }
        },
        onError: (code) => {
          if (code === "MIC_DENIED") {
            this.transcript = "";
            this.updateInterimUi("");
            this.errorMessage = "Microphone permission needed. Tap Enable Voice or check browser mic permissions.";
            this.stopMicResources(true);
            this.voiceEnabled = false;
            try { localStorage.removeItem("crivi-handsfree"); } catch {}
            this.setState("error");
          } else if (code === "AUDIO_CAPTURE") {
            this.releaseVisualizerMicLock();
          } else if (code === "NETWORK_ERROR") {
            this.errorMessage = "Speech service connection interrupted; retrying automatically…";
            this.render();
          }
        }
      });
    }

    startWakeWordListening() {
      if (!this.voiceEnabled || !this.continuousWake || document.hidden) return;
      if (!this.stt.isSupported()) return;
      // Ensure no getUserMedia track competes with Web Speech API in background wake mode
      this.releaseVisualizerMicLock();
      this.stt.startWakeLoop({
        langCode: sttLocaleFor(this.language),
        isEchoLocked: () => this.tts.isEchoLocked(),
        onWake: (inlineCmd) => {
          this.handleWakeDetected(inlineCmd);
        },
        onError: (code) => {
          if (code === "MIC_DENIED") {
            this.errorMessage = "Microphone permission was revoked. Re-enable or type below.";
            this.stopMicResources(true);
            this.setState("error");
          } else if (code === "AUDIO_CAPTURE") {
            this.releaseVisualizerMicLock();
            setTimeout(() => {
              if (this.voiceEnabled && this.continuousWake && !document.hidden) {
                this.startWakeWordListening();
              }
            }, 500);
          }
        }
      });
    }

    handleWakeDetected(inlineCommand) {
      this.panelOpen = true;
      this.errorMessage = "";
      this.tts.stop();

      if (inlineCommand) {
        this.transcript = inlineCommand;
        this.processUtterance(inlineCommand, false);
        return;
      }

      const greetLang = detectLangQuick("", this.language);
      const greetText = GREETINGS[greetLang] || GREETINGS.en;
      this.reply = greetText;
      this.pushMessage("assistant", greetText);
      this.setState("speaking");
      this.tts.speak(greetText, greetLang, {
        onEnd: () => {
          if (this.state !== "sleeping" && this.voiceEnabled) {
            if (this.alwaysListen) {
              this.resumeListeningAfterTurn(420);
            } else {
              this.captureSpokenCommand();
            }
          } else {
            this.setState("idle");
          }
        }
      });
    }

    captureSpokenCommand() {
      if (!this.voiceEnabled) {
        this.enableVoiceAssistant(true);
        return;
      }
      if (!this.stt.isSupported()) {
        this.errorMessage = "Live speech recognition requires Chrome/Edge. Please type your message below.";
        this.setState("error");
        return;
      }
      this.tts.stop();
      this.panelOpen = true;
      this.errorMessage = "";
      this.transcript = "Listening… speak now";
      this.setState("listening");

      this.stt.captureCommand({
        langCode: sttLocaleFor(this.language),
        isEchoLocked: () => this.tts.isEchoLocked(),
        onMicContention: () => {
          this.releaseVisualizerMicLock();
        },
        onInterim: (interim) => {
          this.transcript = interim;
          const el = this.rootEl?.querySelector(".crivi-msg-user.is-interim");
          if (el) el.textContent = interim;
        },
        onFinal: (finalText) => {
          this.transcript = "";
          this.processUtterance(finalText, false);
        },
        onError: (code) => {
          this.transcript = "";
          if (code === "MIC_DENIED") {
            this.errorMessage = "Microphone permission denied. Type your request below or allow mic access.";
            this.setState("error");
          } else if (code === "NETWORK_ERROR") {
            this.errorMessage = "Browser speech service unreachable. Check connection or type below.";
            this.setState("error");
          } else if (code === "NO_SPEECH" || code === "COMMAND_TIMEOUT") {
            this.resumeListeningAfterTurn(220);
            if (!this.alwaysListen) this.setState("idle");
          } else {
            this.errorMessage = "Could not hear voice clearly. Tap the mic and try again, or type below.";
            this.resumeListeningAfterTurn(350);
            if (!this.alwaysListen) this.setState("error");
          }
        }
      });
    }

    getPageContext() {
      let siteLanguage = "en";
      try { siteLanguage = localStorage.getItem("garaa-language") || "en"; } catch {}
      const bridge = window.CrivexAssistantBridge;
      if (bridge && typeof bridge.getContext === "function") {
        return { ...bridge.getContext(), siteLanguage };
      }
      return { pageId: "dashboard", pageTitle: document.title || "Crivex", inWorkspace: true, siteLanguage };
    }

    executeAllowlistedAction(action) {
      if (!action || action.type === "NONE") return;
      const bridge = window.CrivexAssistantBridge;
      if (action.type === "SLEEP") {
        this.goToSleep(false);
        return;
      }
      if (!bridge) return;
      if (action.type === "NAVIGATE" && action.targetView) {
        bridge.navigateTo(action.targetView);
      } else if (action.type === "GO_BACK") {
        bridge.goBack();
      } else if (action.type === "OPEN_PROFILE") {
        bridge.openProfile();
      } else if (action.type === "REQUEST_REPORT_DOWNLOAD" && !action.requiresConfirmation) {
        bridge.requestDownloadReport(true);
      }
    }

    matchClientFastNavigation(utterance, lang) {
      const q = String(utterance || "").toLowerCase();
      if (/(?:turn\s+off|power\s+off|switch\s+off|disable)\s*(?:crivi|assistant|voice)?|(?:crivi|क्रिवी)\s*(?:पूरी\s*तरह\s*)?बंद\s*कर[ोा]/i.test(q)) {
        return {
          reply: "",
          action: { type: "POWER_OFF" },
          language: lang,
          silent: true
        };
      }
      if (/^(?:stop(?:\s+speaking|\s+talking)?|quiet|shut\s*up|be\s+quiet|चुप|रुको|बोलू\s*नको)$/i.test(q)) {
        return {
          reply: pickLocalMsg(lang, "Stopped.", "रोक दिया।", "थांबवले."),
          action: { type: "STOP_SPEAKING" },
          language: lang,
          silent: true
        };
      }
      if (/(?:stop\s+crivi|go\s+to\s+sleep|close\s+assistant|sleep\s+crivi|stop\s+listening|थांब|झोप)/i.test(q)) {
        return {
          reply: pickLocalMsg(lang, 'Going to sleep now.', 'मैं अभी स्लीप मोड में जा रही हूँ।', 'मी आता स्लीप मोडमध्ये जात आहे.'),
          action: { type: "SLEEP" },
          language: lang
        };
      }
      if (/(?:unmute|voice\s+on|sound\s+on)/i.test(q)) {
        this.tts.setMuted(false);
        return { reply: pickLocalMsg(lang, "Voice sound unmuted.", "आवाज़ चालू की गई।", "आवाज सुरू केला."), action: { type: "NONE" }, language: lang };
      }
      if (/(?:mute\s*(?:voice|crivi|sound)?|sound\s+off)/i.test(q)) {
        this.tts.setMuted(true);
        return { reply: pickLocalMsg(lang, "Voice muted.", "आवाज़ म्यूट की गई।", "आवाज म्यूट केला."), action: { type: "NONE" }, language: lang, silent: true };
      }
      if (/^(?:wake\s+word\s+(?:mode|only)|stop\s+always\s+listening|use\s+wake\s+word)\b/i.test(q)) {
        this.alwaysListen = false;
        try { localStorage.setItem("crivi-listen-mode", "wake"); } catch {}
        return {
          reply: pickLocalMsg(lang, 'Switched to Wake Word mode. Say Hey Crivi whenever you need me.', 'वेक वर्ड मोड चालू किया गया। जब ज़रूरत हो "Hey Crivi" कहें।', 'वेक वर्ड मोड सुरू केला आहे. गरज असल्यास "Hey Crivi" म्हणा.'),
          action: { type: "NONE" },
          language: lang
        };
      }
      if (/^(?:always\s+listen|hands\s*free(?:\s+mode)?|keep\s+listening)\b/i.test(q)) {
        this.alwaysListen = true;
        try { localStorage.setItem("crivi-listen-mode", "always"); } catch {}
        return {
          reply: pickLocalMsg(lang, 'Always-listen mode is active. Speak your commands directly without clicking.', 'ऑलवेज-लिसन मोड चालू है। बिना क्लिक किए सीधे बोलें।', 'ऑलवेज-लिसन मोड सुरू आहे. क्लिक न करता थेट बोला.'),
          action: { type: "NONE" },
          language: lang
        };
      }
      const hasExplicitNavVerb = /(?:^|\b)(?:open|go\s+to|navigate|launch|switch\s+to|take\s+me\s+to|खोलो|खोलिए|उघडा|यावर\s*जा)\b/i.test(q);
      const isAnalyticalQuestion = /\?$|^(?:why|how|what|when|which|explain|summar|analy[sz]e|tell\s+me|guide\s+me|can\s+you\s+explain|is\s+this)\b|\b(?:for\s+hr|risk\s+(?:level|score|assessment)|suspicious|forgery|tamper|why\s+did|how\s+does|meaning\s+of|summarize|summary|सारांश|क्यों|कैसे|समझा|समजाव)/i.test(q);
      if (isAnalyticalQuestion && !hasExplicitNavVerb) return null;

      const fastNav = [
        [/(?:open|show|go\s+to|launch|start)?\s*(?:garaa\s*)?(?:cyber\s*)?shield\b|गारा\s*शील्ड|शील्ड/i, "shield", "Opening Garaa Shield.", "गारा शील्ड खोल रही हूँ।", "गारा शील्ड उघडत आहे."],
        [/(?:open|show|go\s+to)\s+(?:my\s+)?dashboard|डैशबोर्ड|डॅशबोर्ड/i, "dashboard", "Opening Dashboard.", "डैशबोर्ड खोल रही हूँ।", "डॅशबोर्ड उघडत आहे."],
        [/(?:verify\s+(?:a\s+)?document|open\s+verify|start\s+verification|scan\s+document|डॉक्यूमेंट\s*वेरिफाई|दस्तावेज़\s*जांच|दस्तऐवज\s*तपासा)/i, "verify", "Opening Verify Document.", "दस्तावेज़ सत्यापन पेज खोल रही हूँ।", "दस्तऐवज पडताळणी पृष्ठ उघडत आहे."],
        [/(?:smart\s*scan|auto\s*scan|स्मार्ट\s*स्कैन|स्मार्ट\s*स्कॅन)/i, "smartscan", "Opening Smart Scan.", "स्मार्ट स्कैन खोल रही हूँ।", "स्मार्ट स्कॅन उघडत आहे."],
        [/(?:identity\s*check|face\s*match|compare\s*face|आइडेंटिटी\s*चेक|चेहरा\s*मिलान|ओळख\s*तपासा)/i, "identity", "Opening Identity Check.", "आइडेंटिटी चेक खोल रही हूँ।", "ओळख पडताळणी उघडत आहे."],
        [/(?:verification\s+history|show\s+(?:my\s+)?history|past\s+scans|हिस्ट्री|इतिहास)/i, "history", "Opening Verification History.", "वेरिफिकेशन हिस्ट्री खोल रही हूँ।", "पडताळणी इतिहास उघडत आहे."],
        [/(?:open|show)\s+(?:my\s+)?(?:verification\s+)?reports?|रिपोर्ट्स|अहवाल\s*दाखवा/i, "reports", "Opening Reports.", "रिपोर्ट्स पेज खोल रही हूँ।", "अहवाल पृष्ठ उघडत आहे."],
        [/(?:open|show)\s+(?:my\s+)?profile|प्रोफाइल|प्रोफाईल/i, null, "Opening your profile.", "आपकी प्रोफाइल खोल रही हूँ।", "तुमचे प्रोफाईल उघडत आहे."],
        [/(?:cyber\s*intelligence|watchlist|साइबर\s*इंटेलिजेंस)/i, "cyberintel", "Opening Cyber Intelligence.", "साइबर इंटेलिजेंस खोल रही हूँ।", "सायबर इंटेलिजन्स उघडत आहे."],
        [/(?:integrations?|digilocker|एकीकरण|इंटीग्रेशन)/i, "digilocker", "Opening Integrations.", "इंटीग्रेशन पेज खोल रही हूँ।", "इंटिग्रेशन पृष्ठ उघडत आहे."],
        [/(?:^go\s+back\b|previous\s+page|navigate\s+back|वापस\s*जाओ|मागे\s*जा)/i, "__BACK__", "Going back.", "वापस जा रही हूँ।", "मागे जात आहे."]
      ];
      for (const [rx, target, en, hi, mr] of fastNav) {
        if (rx.test(q)) {
          if (target === "__BACK__") {
            return { reply: pickLocalMsg(lang, en, hi, mr), action: { type: "GO_BACK" }, language: lang };
          }
          if (target === null) {
            return { reply: pickLocalMsg(lang, en, hi, mr), action: { type: "OPEN_PROFILE", targetView: "settings" }, language: lang };
          }
          return { reply: pickLocalMsg(lang, en, hi, mr), action: { type: "NAVIGATE", targetView: target }, language: lang };
        }
      }
      return null;
    }

    async processUtterance(utterance, confirmedSensitive = false) {
      const clean = String(utterance || "").trim();
      if (!clean) return;

      // Pause STT immediately while processing/speaking so speaker output never self-triggers Always-Listen
      if (this.resumeTimer) {
        clearTimeout(this.resumeTimer);
        this.resumeTimer = null;
      }
      this.stt.stop();
      this.tts.stop();

      const activePending = this.pendingConfirmation;
      if (activePending && !confirmedSensitive) {
        const q = clean.toLowerCase();
        if (/^(?:yes|yeah|yep|confirm|ok|okay|sure|proceed|download(?:\s+it)?|हाँ|हां|हो|डाउनलोड\s*कर[ोा]?)\b/i.test(q)) {
          await this.resolveConfirmation(true);
          return;
        }
        if (/^(?:no|nope|cancel|abort|don'?t|नहीं|नको|रद्द)\b/i.test(q)) {
          await this.resolveConfirmation(false);
          return;
        }
      }

      this.panelOpen = true;
      this.errorMessage = "";
      this.pendingConfirmation = null;
      this.transcript = "";
      this.draftText = "";
      this.pushMessage("user", clean);

      const quickLang = detectLangQuick(clean, this.language);
      const clientFast = !confirmedSensitive ? this.matchClientFastNavigation(clean, quickLang) : null;
      if (clientFast) {
        if (clientFast.action.type === "POWER_OFF") {
          this.turnCompletelyOff();
          return;
        }
        if (clientFast.action.type === "STOP_SPEAKING") {
          this.tts.stop();
          this.reply = clientFast.reply;
          this.pushMessage("assistant", this.reply);
          this.setState("idle");
          if (this.voiceEnabled && this.alwaysListen) this.resumeListeningAfterTurn(500);
          return;
        }
        this.reply = clientFast.reply;
        this.pushMessage("assistant", this.reply);
        if (clientFast.action.type !== "SLEEP") {
          this.executeAllowlistedAction(clientFast.action);
        }
        const willSleep = clientFast.action.type === "SLEEP";
        if (clientFast.silent || this.tts.muted || this.tts.volume <= 0.01) {
          if (willSleep) this.goToSleep(true);
          else {
            this.setState("idle");
            this.resumeListeningAfterTurn(360);
          }
          return;
        }
        // Start speech and UI update in the exact same frame so voice & writing begin together
        this.tts.speak(this.reply, clientFast.language, {
          onEnd: () => {
            if (willSleep) {
              this.goToSleep(true);
            } else {
              this.resumeListeningAfterTurn(440);
              if (!this.alwaysListen || !this.voiceEnabled) this.setState("idle");
            }
          }
        });
        this.setState("speaking");
        return;
      }

      this.setState("processing");

      const ctx = this.getPageContext();
      const resp = await this.api.query({
        utterance: clean,
        language: this.language,
        pageContext: ctx,
        confirmedSensitiveAction: confirmedSensitive
      });

      let payload;
      if (resp.ok && resp.data) {
        payload = resp.data;
        if (payload.aiStatus === "AI_QUOTA_EXCEEDED" || payload.aiStatus === "AI_INVALID_KEY") {
          this.errorMessage =
            payload.aiStatus === "AI_INVALID_KEY"
              ? "Server AI key rejected; using verified Crivex knowledge base."
              : "AI quota reached; using verified Crivex knowledge base.";
        }
      } else {
        const lang = detectLangQuick(clean, this.language);
        payload = runOfflineLocalFallback(clean, lang, ctx);
        if (resp.code === "RATE_LIMITED") {
          this.errorMessage = resp.message;
        }
      }

      this.reply = payload.reply || "";
      this.pushMessage("assistant", this.reply);

      if (payload.action && payload.action.requiresConfirmation) {
        this.pendingConfirmation = payload.action;
        this.pendingUtterance = clean;
      } else if (payload.action && payload.action.type !== "SLEEP") {
        this.executeAllowlistedAction(payload.action);
      }

      const willSleep = payload.action && payload.action.type === "SLEEP";
      if (this.tts.muted || this.tts.volume <= 0.01) {
        if (willSleep) this.goToSleep(true);
        else {
          this.setState("idle");
          this.resumeListeningAfterTurn(360);
        }
        return;
      }
      // Trigger speaking immediately alongside rendering the reply text
      this.tts.speak(this.reply, payload.language || detectLangQuick(clean, this.language), {
        onEnd: () => {
          if (willSleep) {
            this.goToSleep(true);
          } else {
            this.resumeListeningAfterTurn(460);
            if (!this.alwaysListen || !this.voiceEnabled) this.setState("idle");
          }
        }
      });
      this.setState("speaking");
    }

    async resolveConfirmation(approved) {
      const pending = this.pendingConfirmation;
      const utt = this.pendingUtterance;
      this.pendingConfirmation = null;
      this.pendingUtterance = "";
      if (!pending) return;

      await this.api.confirmAction(pending.type, approved, this.getPageContext().pageId);
      if (approved) {
        this.processUtterance(utt || "download verification report", true);
      } else {
        this.reply = "Download cancelled.";
        this.pushMessage("assistant", this.reply);
        this.setState("speaking");
        this.tts.speak(this.reply, detectLangQuick("", this.language), {
          onEnd: () => {
            this.resumeListeningAfterTurn(420);
            if (!this.alwaysListen || !this.voiceEnabled) this.setState("idle");
          }
        });
      }
    }

    goToSleep(clearMemory = true) {
      this.tts.stop();
      this.stopMicResources(true);
      try {
        localStorage.removeItem("crivi-handsfree");
        localStorage.setItem("crivi-sleeping", "1");
      } catch {}
      this.panelOpen = false;
      this.transcript = "";
      this.pendingConfirmation = null;
      if (clearMemory) {
        this.api.clearSession();
      }
      this.setState("sleeping");
    }

    renderActionIcon() {
      if (this.state === "speaking") return ICONS.stop;
      if (this.draftText.trim().length > 0) return ICONS.send;
      return ICONS.mic;
    }

    render() {
      if (!this.rootEl) return;
      const root = this.rootEl;

      if (this.poweredOff) {
        root.innerHTML = `
          <div class="crivi-launcher-wrap">
            <button type="button" class="crivi-off-pill" data-crivi-power-on title="Turn On Crivi AI">
              ${ICONS.power}
              <span>Crivi Off</span>
            </button>
          </div>
        `;
        if (this.edgeEl) this.edgeEl.className = "crivi-state-sleeping";
        root.querySelector("[data-crivi-power-on]")?.addEventListener("click", () => this.turnBackOn());
        return;
      }

      const prevInput = root.querySelector(".crivi-text-input");
      const activeVal = prevInput ? prevInput.value : this.draftText;
      this.draftText = activeVal;

      const isActiveVoice = ["listening", "processing", "speaking"].includes(this.state);
      const stateText =
        this.state === "listening"
          ? (this.alwaysListen ? "Always Listening" : "Listening")
          : this.state === "processing"
            ? "Thinking"
            : this.state === "speaking"
              ? "Speaking"
              : this.state === "error"
                ? "Attention"
                : this.state === "sleeping"
                  ? "Asleep"
                  : this.voiceEnabled
                    ? 'Say "Hey Nova" or "Hey Crivi"'
                    : "Assistant";

      const dotClass = ["listening", "processing", "speaking", "error"].includes(this.state) ? this.state : "";

      const uiLang = detectLangQuick("", this.language);
      const hasActiveScan = Boolean(this.getPageContext()?.activeResultSummary);
      const welcomeCopy =
        uiLang === "hi"
          ? {
              title: "मैं आपकी क्या मदद कर सकती हूँ?",
              sub: "दस्तावेज़ जोखिम विश्लेषण, HR रिपोर्ट सारांश, क्रमबद्ध मार्गदर्शन या 'Hey Crivi' बोलकर पूछें।",
              p1: [hasActiveScan ? "इस स्कैन का जोखिम और संदिग्ध बिंदु समझाओ" : "यह पेज हिंदी में समझाओ", hasActiveScan ? "इस दस्तावेज़ के संदिग्ध बिंदु, जोखिम स्तर और अगला कदम हिंदी में समझाओ" : "यह पेज हिंदी में समझाओ"],
              p2: ["HR टीम के लिए वेरिफिकेशन रिपोर्ट सारांश दें", "HR टीम के लिए रिपोर्ट सारांश दें"],
              p3: ["क्रमबद्ध मदद और DPDP गोपनीयता नियम बताएं", "DPDP गोपनीयता और सत्यापन कदम बताओ"]
            }
          : uiLang === "mr"
            ? {
                title: "मी तुम्हाला कशी मदत करू शकते?",
                sub: "दस्तऐवज धोका विश्लेषण, HR अहवाल सारांश, पायरीनुसार मदत किंवा 'Hey Crivi' म्हणून विचारा.",
                p1: [hasActiveScan ? "या स्कॅनचा धोका व संशयास्पद मुद्दे समजावून सांगा" : "हे पृष्ठ मराठीत समजावून सांगा", hasActiveScan ? "हा दस्तऐवज संशयास्पद का आहे आणि पुढे काय करावे?" : "हे पृष्ठ मराठीत समजावून सांगा"],
                p2: ["HR टीमसाठी पडताळणी अहवाल सारांश द्या", "HR साठी अहवाल सारांश द्या"],
                p3: ["DPDP गोपनीयता व संमती नियम काय आहेत?", "DPDP गोपनीयता नियम सांगा"]
              }
            : {
                title: "How can I help with Crivex?",
                sub: 'Analyze documents, interpret fraud risk, generate HR summaries, or say "Hey Crivi".',
                p1: [hasActiveScan ? "Analyze current result & fraud risk" : "Explain this page & guide me step by step", hasActiveScan ? "Analyze this result, explain why it is flagged, and tell me the fraud risk & next steps" : "Explain this page and guide me step by step"],
                p2: ["Summarize verification report for HR team", "Summarize verification report for HR"],
                p3: ["Explain DPDP consent & privacy rules", "Explain DPDP privacy rules"]
              };

      const threadHtml =
        this.messages.length === 0 && !this.transcript && this.state !== "processing"
          ? `
          <div class="crivi-empty-welcome">
            <img src="/crivi-mascot.png" alt="Crivi AI" />
            <div class="crivi-empty-title">${this.escapeHtml(welcomeCopy.title)}</div>
            <div class="crivi-empty-sub">${this.escapeHtml(welcomeCopy.sub)}</div>
            <div class="crivi-prompt-list">
              <button type="button" class="crivi-prompt-row" data-crivi-chip="${this.escapeAttr(welcomeCopy.p1[1])}">${this.escapeHtml(welcomeCopy.p1[0])} <span>→</span></button>
              <button type="button" class="crivi-prompt-row" data-crivi-chip="${this.escapeAttr(welcomeCopy.p2[1])}">${this.escapeHtml(welcomeCopy.p2[0])} <span>→</span></button>
              <button type="button" class="crivi-prompt-row" data-crivi-chip="${this.escapeAttr(welcomeCopy.p3[1])}">${this.escapeHtml(welcomeCopy.p3[0])} <span>→</span></button>
            </div>
          </div>`
          : `
          ${this.messages
            .map((m) =>
              m.role === "user"
                ? `<div class="crivi-msg-user">${this.escapeHtml(m.text)}</div>`
                : `<div class="crivi-msg-assistant">
                    <img class="crivi-msg-avatar" src="/crivi-mascot.png" alt="Crivi" />
                    <div class="crivi-msg-text">${this.escapeHtml(m.text)}</div>
                  </div>`
            )
            .join("")}
          ${this.transcript ? `<div class="crivi-msg-user is-interim">${this.escapeHtml(this.transcript)}</div>` : ""}
          ${
            this.state === "processing"
              ? `<div class="crivi-msg-assistant">
                  <img class="crivi-msg-avatar" src="/crivi-mascot.png" alt="Crivi" />
                  <div class="crivi-thinking-dots" aria-label="Thinking"><span></span><span></span><span></span></div>
                </div>`
              : ""
          }`;

      root.innerHTML = `
        ${
          this.panelOpen
            ? `
          <section class="crivi-panel" role="dialog" aria-label="Crivi AI">
            <header class="crivi-panel-header">
              <div class="crivi-header-id">
                <img src="/crivi-mascot.png" alt="Crivi" />
                <div class="crivi-title-wrap">
                  <span class="crivi-title">Crivi</span>
                  <span class="crivi-state-pill ${isActiveVoice ? "is-active" : ""}">· ${stateText}</span>
                </div>
              </div>
              <div class="crivi-header-actions">
                <button
                  type="button"
                  class="crivi-mode-pill ${this.alwaysListen ? "is-always" : ""}"
                  data-crivi-mode-toggle
                  title="${this.alwaysListen ? "Always listening for commands after every reply (click for Wake Word only)" : "Waiting for Hey Crivi (click for Always Listening)"}"
                >${this.alwaysListen ? "Always On" : "Wake Word"}</button>
                <button
                  type="button"
                  class="crivi-ghost-btn ${this.tts.muted ? "is-muted" : ""}"
                  data-crivi-mute
                  title="${this.tts.muted ? "Unmute Crivi voice" : "Mute Crivi voice"}"
                  aria-label="${this.tts.muted ? "Unmute Crivi voice" : "Mute Crivi voice"}"
                >${this.tts.muted || this.tts.volume <= 0.01 ? ICONS.volOff : ICONS.volOn}</button>
                <select class="crivi-ghost-select" aria-label="Voice language" data-crivi-lang>
                  <option value="auto" ${this.language === "auto" ? "selected" : ""}>Auto</option>
                  <option value="en" ${this.language === "en" ? "selected" : ""}>EN</option>
                  <option value="hi" ${this.language === "hi" ? "selected" : ""}>HI</option>
                  <option value="mr" ${this.language === "mr" ? "selected" : ""}>MR</option>
                </select>
                <button type="button" class="crivi-ghost-btn crivi-power-btn" data-crivi-power-off title="Turn Off Crivi Completely" aria-label="Turn Off Crivi Completely">${ICONS.power}</button>
                <button type="button" class="crivi-ghost-btn" data-crivi-minimize title="Minimize" aria-label="Minimize">${ICONS.close}</button>
              </div>
            </header>

            <div class="crivi-body" data-crivi-scroll>
              ${this.errorMessage ? `<div class="crivi-inline-alert">${this.escapeHtml(this.errorMessage)}</div>` : ""}
              ${threadHtml}
              ${
                this.pendingConfirmation
                  ? `
                <div class="crivi-confirm-box">
                  <div>${this.escapeHtml(this.pendingConfirmation.confirmationPrompt || "Confirm sensitive action?")}</div>
                  <div class="crivi-btn-row">
                    <button type="button" class="crivi-btn-solid" data-crivi-confirm="yes">Confirm Download</button>
                    <button type="button" class="crivi-btn-outline" data-crivi-confirm="no">Cancel</button>
                  </div>
                </div>`
                  : ""
              }
            </div>

            <div class="crivi-wave-bar ${isActiveVoice ? "" : "is-quiet"}">
              <canvas class="crivi-wave-canvas" width="372" height="22"></canvas>
            </div>

            <footer class="crivi-footer">
              <div class="crivi-voice-hint">
                ${
                  !this.voiceEnabled
                    ? `<button type="button" class="crivi-voice-link" data-crivi-enable-mic>Enable Always-Listen</button>`
                    : this.alwaysListen
                      ? `<span>Always listening</span><button type="button" class="crivi-voice-link" data-crivi-mode-toggle>Wake Only</button>`
                      : `<span>Wake ("Hey Crivi")</span><button type="button" class="crivi-voice-link" data-crivi-mode-toggle>Always On</button>`
                }
                <label class="crivi-vol-wrap" title="Voice volume">
                  <span class="crivi-vol-label">Vol</span>
                  <input type="range" class="crivi-vol-range" min="0" max="100" value="${this.tts.muted ? 0 : Math.round((this.tts.volume ?? 0.52) * 100)}" data-crivi-vol />
                </label>
              </div>
              <form class="crivi-composer" data-crivi-form>
                <input class="crivi-text-input" type="text" placeholder="${this.voiceEnabled && this.alwaysListen ? 'Speaking hands-free or type a message...' : 'Message Crivi or say \"Hey Crivi\"...'}" value="${this.escapeAttr(this.draftText)}" />
                <button
                  type="button"
                  class="crivi-action-circle ${this.state === "listening" ? "is-listening" : this.draftText.trim() ? "is-send" : ""}"
                  data-crivi-action-btn
                  title="${this.state === "speaking" ? "Stop speaking now" : this.state === "listening" ? "Listening hands-free" : this.draftText.trim() ? "Send" : "Speak to Crivi"}"
                  aria-label="${this.state === "speaking" ? "Stop speaking now" : this.draftText.trim() ? "Send" : "Speak to Crivi"}"
                >
                  ${this.renderActionIcon()}
                </button>
              </form>
            </footer>
          </section>`
            : ""
        }
        <div class="crivi-launcher-wrap">
          ${
            !this.panelOpen && !this.voiceEnabled
              ? `<button type="button" class="crivi-enable-pill" data-crivi-enable-pill>Enable Voice</button>`
              : !this.panelOpen && this.voiceEnabled && this.alwaysListen && this.state !== "sleeping"
                ? `<button type="button" class="crivi-listening-pill" data-crivi-open-panel><span class="crivi-live-dot"></span>Listening</button>`
                : ""
          }
          ${
            !this.panelOpen
              ? `<button type="button" class="crivi-mini-off-btn" data-crivi-power-off title="Turn Off Crivi Completely" aria-label="Turn Off Crivi Completely">${ICONS.power}</button>`
              : ""
          }
          <button
            type="button"
            class="crivi-mascot-btn ${this.panelOpen ? "is-active" : ""}"
            data-crivi-toggle
            aria-label="Crivi AI"
            title="Crivi AI (Ctrl+Shift+C)"
          >
            <img src="/crivi-mascot.png" alt="Crivi AI Mascot" />
            <span class="crivi-status-dot ${dotClass}"></span>
          </button>
        </div>
      `;

      const scroller = root.querySelector("[data-crivi-scroll]");
      if (scroller) scroller.scrollTop = scroller.scrollHeight;

      const canvas = root.querySelector(".crivi-wave-canvas");
      if (canvas) {
        if (!this.visualizer || this.visualizer.canvas !== canvas) {
          if (this.visualizer) this.visualizer.destroy();
          this.visualizer = new P.WebAudioVisualizer(canvas);
          if (this.micStream) this.visualizer.attachStream(this.micStream);
          this.visualizer.setMode(this.state);
        }
      } else if (this.visualizer) {
        this.visualizer.destroy();
        this.visualizer = null;
      }

      this.bindDomEvents(root);
    }

    bindDomEvents(root) {
      root.querySelector("[data-crivi-toggle]")?.addEventListener("click", () => {
        this.panelOpen = !this.panelOpen;
        if (this.panelOpen && this.state === "sleeping") {
          this.setState("idle");
        } else {
          this.render();
        }
      });

      root.querySelector("[data-crivi-minimize]")?.addEventListener("click", () => {
        this.panelOpen = false;
        this.render();
      });

      root.querySelectorAll("[data-crivi-mode-toggle]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.toggleListenMode();
        });
      });

      root.querySelector("[data-crivi-open-panel]")?.addEventListener("click", () => {
        this.panelOpen = true;
        this.render();
      });

      root.querySelector("[data-crivi-enable-pill]")?.addEventListener("click", () => {
        this.enableVoiceAssistant(true);
      });
      root.querySelector("[data-crivi-enable-mic]")?.addEventListener("click", () => {
        this.enableVoiceAssistant(true);
      });

      const inputEl = root.querySelector(".crivi-text-input");
      const actionBtn = root.querySelector("[data-crivi-action-btn]");
      if (inputEl && actionBtn) {
        inputEl.addEventListener("input", () => {
          this.draftText = inputEl.value;
          const isSpeaking = this.state === "speaking";
          actionBtn.innerHTML = this.renderActionIcon();
          actionBtn.className = `crivi-action-circle ${
            this.state === "listening" ? "is-listening" : this.draftText.trim() && !isSpeaking ? "is-send" : ""
          }`;
        });
      }

      actionBtn?.addEventListener("click", () => {
        if (this.state === "speaking") {
          this.tts.stop();
          this.setState("idle");
          if (this.voiceEnabled && this.alwaysListen) {
            this.resumeListeningAfterTurn(650);
          } else if (this.continuousWake) {
            this.startWakeWordListening();
          }
          return;
        }
        if (this.state === "listening") {
          this.stt.stop();
          this.transcript = "";
          this.updateInterimUi("");
          if (this.alwaysListen) {
            this.resumeListeningAfterTurn(80);
          } else {
            if (this.continuousWake) this.startWakeWordListening();
            this.setState("idle");
          }
          return;
        }
        const val = inputEl ? inputEl.value.trim() : "";
        if (val) {
          if (inputEl) inputEl.value = "";
          this.draftText = "";
          this.processUtterance(val, false);
          return;
        }
        this.captureSpokenCommand();
      });

      root.querySelector("[data-crivi-sleep]")?.addEventListener("click", () => {
        this.goToSleep(true);
      });

      root.querySelectorAll("[data-crivi-power-off]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.turnCompletelyOff();
        });
      });

      root.querySelector("[data-crivi-mute]")?.addEventListener("click", () => {
        this.tts.setMuted(!this.tts.muted);
        if (this.tts.muted && this.state === "speaking") {
          this.setState("idle");
          if (this.voiceEnabled && this.alwaysListen) this.resumeListeningAfterTurn(250);
        } else {
          this.render();
        }
      });

      root.querySelector("[data-crivi-vol]")?.addEventListener("input", (e) => {
        const pct = Number(e.target.value || 0);
        this.tts.setVolume(pct / 100);
        if (pct === 0) this.tts.setMuted(true);
      });

      root.querySelector("[data-crivi-lang]")?.addEventListener("change", (e) => {
        this.language = e.target.value;
        this.render();
        if (this.voiceEnabled) {
          this.resumeListeningAfterTurn(60);
        }
      });

      root.querySelectorAll("[data-crivi-chip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const text = btn.getAttribute("data-crivi-chip");
          this.processUtterance(text, false);
        });
      });

      root.querySelectorAll("[data-crivi-confirm]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.resolveConfirmation(btn.getAttribute("data-crivi-confirm") === "yes");
        });
      });

      root.querySelector("[data-crivi-form]")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = inputEl ? inputEl.value.trim() : "";
        if (!val) return;
        if (inputEl) inputEl.value = "";
        this.draftText = "";
        this.processUtterance(val, false);
      });
    }

    escapeHtml(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    escapeAttr(str) {
      return this.escapeHtml(str).replace(/'/g, "&#39;");
    }
  }

  window.CriviAssistantInstance = new CriviController();
})();
