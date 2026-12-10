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
    moon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>'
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
    if (choice === "en" || choice === "hi" || choice === "mr") return choice;
    if (/[\u0900-\u097F]/.test(text || "")) {
      return /(माझ[ाेीय]|तुम्ही|दस्तऐवज|तपासा|अहवाल|ओळख|मागे|काय|कसे|आहे|मदत)/.test(text) ? "mr" : "hi";
    }
    try {
      const siteLang = localStorage.getItem("garaa-language");
      if (siteLang === "hi" || siteLang === "mr") return siteLang;
    } catch {}
    return "en";
  }

  function runOfflineLocalFallback(utterance, lang, ctx) {
    const q = String(utterance || "").toLowerCase();
    if (/(?:stop\s+crivi|go\s+to\s+sleep|close\s+assistant|बंद|थांब)/i.test(q)) {
      return { reply: "Going to sleep now.", action: { type: "SLEEP" }, language: lang };
    }
    const navMap = [
      [/dashboard|डैशबोर्ड|डॅशबोर्ड/i, "dashboard", "Opening Dashboard."],
      [/verify\s*(?:a\s*)?document|वेरिफाई|तपासा/i, "verify", "Opening Verify Document."],
      [/smart\s*scan|स्मार्ट/i, "smartscan", "Opening Smart Scan."],
      [/identity|face|ओळख|चेहरा/i, "identity", "Opening Identity Check."],
      [/history|हिस्ट्री|इतिहास/i, "history", "Opening Verification History."],
      [/report|रिपोर्ट|अहवाल/i, "reports", "Opening Reports."],
      [/profile|प्रोफाइल/i, "settings", "Opening Profile & Settings."],
      [/cyber/i, "cyberintel", "Opening Cyber Intelligence."]
    ];
    for (const [rx, view, reply] of navMap) {
      if (rx.test(q)) return { reply, action: { type: "NAVIGATE", targetView: view }, language: lang };
    }
    if (/explain\s+this\s+page/i.test(q)) {
      return { reply: `You are viewing ${ctx.pageTitle || ctx.pageId}. Ask me to verify a document, inspect results, or open reports.`, action: { type: "NONE" }, language: lang };
    }
    if (/go\s+back/i.test(q)) {
      return { reply: "Going back.", action: { type: "GO_BACK" }, language: lang };
    }
    return {
      reply: "I'm currently in offline mode — navigation works locally, and AI answers will resume when the backend server reconnects.",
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
        if (document.hidden && this.continuousWake) {
          this.stopMicResources(false);
        } else if (!document.hidden && this.voiceEnabled && this.continuousWake && this.state !== "sleeping") {
          this.startWakeWordListening();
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

    releaseVisualizerMicLock() {
      if (this.visualizer) this.visualizer.detachStream();
      if (this.micStream) {
        try {
          this.micStream.getTracks().forEach((t) => t.stop());
        } catch {}
        this.micStream = null;
      }
    }

    async enableVoiceAssistant(autoListenCommand = true) {
      this.panelOpen = true;
      this.errorMessage = "";
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        // Fallback cleanly if SpeechRecognition works directly without getUserMedia stream
        if (this.stt.isSupported()) {
          this.voiceEnabled = true;
          this.continuousWake = true;
          this.captureSpokenCommand();
          return;
        }
        this.voiceEnabled = false;
        this.errorMessage = "Microphone access is unavailable in this browser. Type your question below.";
        this.setState("error");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        this.micStream = stream;
        this.voiceEnabled = true;
        this.continuousWake = true;
        if (this.visualizer) this.visualizer.attachStream(stream);

        if (autoListenCommand) {
          this.captureSpokenCommand();
        } else {
          const msg = 'Voice active. Say "Hey Crivi" anytime or tap the mic.';
          this.reply = msg;
          this.pushMessage("assistant", msg);
          this.startWakeWordListening();
          this.setState("idle");
        }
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

    startWakeWordListening() {
      if (!this.voiceEnabled || !this.continuousWake || document.hidden) return;
      if (!this.stt.isSupported()) return;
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
            this.captureSpokenCommand();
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
            if (this.continuousWake) this.startWakeWordListening();
            this.setState("idle");
          } else {
            this.errorMessage = "Could not hear voice clearly. Tap the mic and try again, or type below.";
            if (this.continuousWake) this.startWakeWordListening();
            this.setState("error");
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

    async processUtterance(utterance, confirmedSensitive = false) {
      const clean = String(utterance || "").trim();
      if (!clean) return;
      this.tts.stop();
      this.panelOpen = true;
      this.errorMessage = "";
      this.pendingConfirmation = null;
      this.transcript = "";
      this.draftText = "";
      this.pushMessage("user", clean);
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
      this.setState("speaking");
      this.tts.speak(this.reply, payload.language || detectLangQuick(clean, this.language), {
        onEnd: () => {
          if (willSleep) {
            this.goToSleep(true);
          } else {
            if (this.continuousWake) this.startWakeWordListening();
            this.setState("idle");
          }
        }
      });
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
        this.setState("idle");
      }
    }

    goToSleep(clearMemory = true) {
      this.tts.stop();
      this.stopMicResources(true);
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

      const prevInput = root.querySelector(".crivi-text-input");
      const activeVal = prevInput ? prevInput.value : this.draftText;
      this.draftText = activeVal;

      const isActiveVoice = ["listening", "processing", "speaking"].includes(this.state);
      const stateText =
        this.state === "listening"
          ? "Listening"
          : this.state === "processing"
            ? "Thinking"
            : this.state === "speaking"
              ? "Speaking"
              : this.state === "error"
                ? "Attention"
                : this.state === "sleeping"
                  ? "Asleep"
                  : this.voiceEnabled
                    ? "Listening for Hey Crivi"
                    : "Assistant";

      const dotClass = ["listening", "processing", "speaking", "error"].includes(this.state) ? this.state : "";

      const uiLang = detectLangQuick("", this.language);
      const welcomeCopy =
        uiLang === "hi"
          ? {
              title: "मैं आपकी क्या मदद कर सकती हूँ?",
              sub: "दस्तावेज़ जांच, किसी भी पेज को हिंदी में समझने या 'Hey Crivi' बोलकर बात करने के लिए पूछें।",
              p1: ["यह पेज हिंदी में समझाओ", "यह पेज हिंदी में समझाओ"],
              p2: ["डॉक्यूमेंट वेरिफिकेशन कैसे काम करता है?", "डॉक्यूमेंट वेरिफिकेशन कैसे काम करता है?"],
              p3: ["DPDP गोपनीयता और सहमति नियम क्या हैं?", "DPDP गोपनीयता नियम समझाओ"]
            }
          : uiLang === "mr"
            ? {
                title: "मी तुम्हाला कशी मदत करू शकते?",
                sub: "दस्तऐवज पडताळणी, कोणतेही पृष्ठ मराठीत समजून घेण्यासाठी किंवा 'Hey Crivi' म्हणून विचारा.",
                p1: ["हे पृष्ठ मराठीत समजावून सांगा", "हे पृष्ठ मराठीत समजावून सांगा"],
                p2: ["दस्तऐवज पडताळणी कशी काम करते?", "दस्तऐवज पडताळणी कशी काम करते?"],
                p3: ["DPDP गोपनीयता व संमती नियम काय आहेत?", "DPDP गोपनीयता नियम सांगा"]
              }
            : {
                title: "How can I help with Crivex?",
                sub: 'Ask about verifications, navigate pages, or say "Hey Crivi" in English, Hindi, or Marathi.',
                p1: ["Explain this current page", "Explain this page"],
                p2: ["How does document verification work?", "How does document verification work?"],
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
                <select class="crivi-ghost-select" aria-label="Voice language" data-crivi-lang>
                  <option value="auto" ${this.language === "auto" ? "selected" : ""}>Auto</option>
                  <option value="en" ${this.language === "en" ? "selected" : ""}>EN</option>
                  <option value="hi" ${this.language === "hi" ? "selected" : ""}>HI</option>
                  <option value="mr" ${this.language === "mr" ? "selected" : ""}>MR</option>
                </select>
                <button type="button" class="crivi-ghost-btn" data-crivi-sleep title="Sleep assistant" aria-label="Sleep assistant">${ICONS.moon}</button>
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
              ${
                !this.voiceEnabled
                  ? `<div class="crivi-voice-hint">
                      <span>Voice wake-word is off</span>
                      <button type="button" class="crivi-voice-link" data-crivi-enable-mic>Enable "Hey Crivi"</button>
                    </div>`
                  : ""
              }
              <form class="crivi-composer" data-crivi-form>
                <input class="crivi-text-input" type="text" placeholder='Message Crivi or say "Hey Crivi"...' value="${this.escapeAttr(this.draftText)}" />
                <button
                  type="button"
                  class="crivi-action-circle ${this.state === "listening" ? "is-listening" : this.draftText.trim() ? "is-send" : ""}"
                  data-crivi-action-btn
                  title="${this.state === "speaking" ? "Stop speaking" : this.draftText.trim() ? "Send" : "Speak to Crivi"}"
                  aria-label="${this.state === "speaking" ? "Stop speaking" : this.draftText.trim() ? "Send" : "Speak to Crivi"}"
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
          if (this.continuousWake) this.startWakeWordListening();
          this.setState("idle");
          return;
        }
        if (this.state === "listening") {
          this.stt.stop();
          this.transcript = "";
          if (this.continuousWake) this.startWakeWordListening();
          this.setState("idle");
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

      root.querySelector("[data-crivi-lang]")?.addEventListener("change", (e) => {
        this.language = e.target.value;
        this.render();
        if (this.voiceEnabled && this.continuousWake) {
          this.startWakeWordListening();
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
