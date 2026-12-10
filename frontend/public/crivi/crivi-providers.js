/**
 * Modular Provider Interfaces for Crivi AI:
 * - WakeWordProvider (Porcupine optional + local SpeechRecognition continuous fallback)
 * - SpeechToTextProvider (Browser Web Speech API with en-IN / hi-IN / mr-IN)
 * - TextToSpeechProvider (Browser SpeechSynthesis with voice interruption & echo lock)
 * - AudioVisualizer (Web Audio AnalyserNode + clean track teardown)
 * - CriviApiProvider (Authenticated /api/v1/crivi client)
 */
(() => {
  if (typeof window === "undefined") return;

  const WAKE_REGEX = /^(?:hey|hi|ok|hello|सुनो|अरे|हे)\s+crivi[\s,.:!?-]*(.*)$/i;
  const WAKE_DEVANAGARI_REGEX = /^(?:हे|हाय|सुनो|अरे)\s*(?:क्रिवी|क्रिव्ही|krivi|crivi)[\s,.:!?-]*(.*)$/i;

  function parseWakePhrase(transcript) {
    const clean = String(transcript || "").trim();
    if (!clean) return { matched: false, command: "" };
    let m = clean.match(WAKE_REGEX) || clean.match(WAKE_DEVANAGARI_REGEX);
    if (!m) {
      // Handle variants like "hey creepy", "hey krivi", "a crivi" from browser STT phonetic drift
      m = clean.match(/^(?:hey|hi|ok|hello|a)\s+(?:krivi|creepy|crivy|creevey|kreevi)[\s,.:!?-]*(.*)$/i);
    }
    if (!m) return { matched: false, command: "" };
    return { matched: true, command: (m[1] || "").trim() };
  }

  class WebAudioVisualizer {
    constructor(canvasEl) {
      this.canvas = canvasEl;
      this.ctx = canvasEl ? canvasEl.getContext("2d") : null;
      this.audioCtx = null;
      this.analyser = null;
      this.source = null;
      this.rafId = null;
      this.data = null;
      this.mode = "idle"; // idle | listening | processing | speaking
    }

    attachStream(stream) {
      this.detachStream();
      if (!stream) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.audioCtx = new AudioCtx();
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 64;
        this.source = this.audioCtx.createMediaStreamSource(stream);
        this.source.connect(this.analyser);
        this.data = new Uint8Array(this.analyser.frequencyBinCount);
      } catch {
        this.analyser = null;
      }
    }

    detachStream() {
      try {
        if (this.source) this.source.disconnect();
        if (this.audioCtx && this.audioCtx.state !== "closed") this.audioCtx.close();
      } catch {}
      this.source = null;
      this.analyser = null;
      this.audioCtx = null;
      this.data = null;
    }

    setMode(mode) {
      this.mode = mode;
      if (!this.rafId && this.canvas) {
        this.startLoop();
      }
    }

    startLoop() {
      const render = (ts) => {
        if (!this.canvas || !this.ctx) {
          this.rafId = null;
          return;
        }
        const w = this.canvas.width;
        const h = this.canvas.height;
        const ctx = this.ctx;
        ctx.clearRect(0, 0, w, h);

        let energy = 0.08;
        if (this.analyser && this.data && this.mode === "listening") {
          this.analyser.getByteFrequencyData(this.data);
          let sum = 0;
          for (let i = 0; i < this.data.length; i++) sum += this.data[i];
          energy = Math.min(1, Math.max(0.16, (sum / (this.data.length * 255)) * 2.2));
        } else if (this.mode === "speaking") {
          energy = 0.42 + 0.24 * Math.sin(ts * 0.006);
        } else if (this.mode === "processing") {
          energy = 0.24 + 0.08 * Math.sin(ts * 0.004);
        } else if (this.mode === "idle") {
          energy = 0.06;
        }

        const midY = h / 2;
        const waves = [
          { amp: 0.9, freq: 0.022, speed: 0.0042, color: "rgba(37, 99, 235, 0.72)", width: 1.8 },
          { amp: 0.65, freq: 0.031, speed: -0.0034, color: "rgba(139, 92, 246, 0.62)", width: 1.5 },
          { amp: 0.45, freq: 0.017, speed: 0.0026, color: "rgba(6, 182, 212, 0.52)", width: 1.2 }
        ];

        for (const wave of waves) {
          ctx.beginPath();
          ctx.strokeStyle = wave.color;
          ctx.lineWidth = wave.width;
          for (let x = 0; x <= w; x += 4) {
            const normX = x / w;
            const envelope = Math.sin(normX * Math.PI);
            const y =
              midY +
              Math.sin(x * wave.freq + ts * wave.speed) *
                envelope *
                energy *
                wave.amp *
                (h * 0.42);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        this.rafId = requestAnimationFrame(render);
      };
      this.rafId = requestAnimationFrame(render);
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = null;
      this.detachStream();
    }
  }

  class SpeechSynthesisTtsProvider {
    constructor() {
      this.synth = typeof window !== "undefined" ? window.speechSynthesis : null;
      this.speaking = false;
      this.echoGuardUntil = 0;
      this.fallbackTimer = null;
      this.earlyCheckTimer = null;
    }

    clearTimers() {
      if (this.fallbackTimer) {
        clearTimeout(this.fallbackTimer);
        this.fallbackTimer = null;
      }
      if (this.earlyCheckTimer) {
        clearTimeout(this.earlyCheckTimer);
        this.earlyCheckTimer = null;
      }
    }

    isSupported() {
      return Boolean(this.synth && typeof SpeechSynthesisUtterance !== "undefined");
    }

    isEchoLocked() {
      return this.speaking || Boolean(this.synth && this.synth.speaking) || Date.now() < this.echoGuardUntil;
    }

    pickVoice(lang) {
      if (!this.synth) return null;
      const voices = this.synth.getVoices() || [];
      const prefix = lang === "hi" ? "hi" : lang === "mr" ? "mr" : "en";
      return (
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix + "-in")) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix)) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("en")) ||
        null
      );
    }

    speak(text, lang = "en", hooks = {}) {
      this.stop();
      const safeText = String(text || "").slice(0, 650).trim();
      if (!this.isSupported() || !safeText) {
        if (hooks.onEnd) hooks.onEnd();
        return;
      }
      let settled = false;
      const finish = (guardMs = 450) => {
        if (settled) return;
        settled = true;
        this.clearTimers();
        this.speaking = false;
        this.echoGuardUntil = Date.now() + guardMs;
        if (hooks.onEnd) hooks.onEnd();
      };
      try {
        const utt = new SpeechSynthesisUtterance(safeText);
        utt.lang = lang === "hi" ? "hi-IN" : lang === "mr" ? "mr-IN" : "en-IN";
        const voice = this.pickVoice(lang);
        if (voice) utt.voice = voice;
        utt.rate = 1.02;
        utt.pitch = 1.03;

        this.speaking = true;
        if (hooks.onStart) hooks.onStart();

        utt.onend = () => finish(450);
        utt.onerror = () => finish(250);
        this.synth.speak(utt);

        // Chrome without user audio activation or stalled TTS voices can skip onend; fail safe cleanly
        this.earlyCheckTimer = setTimeout(() => {
          if (!settled && this.synth && !this.synth.speaking && !this.synth.pending) {
            finish(200);
          }
        }, 450);
        this.fallbackTimer = setTimeout(() => finish(350), Math.min(12000, Math.max(2500, safeText.length * 80)));
      } catch {
        finish(0);
      }
    }

    stop() {
      this.clearTimers();
      try {
        if (this.synth) this.synth.cancel();
      } catch {}
      if (this.speaking) {
        this.speaking = false;
        this.echoGuardUntil = Date.now() + 250;
      }
    }
  }

  class WebSpeechEngine {
    constructor() {
      this.Recognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;
      this.recognition = null;
      this.active = false;
      this.mode = "idle"; // wake | command
    }

    isSupported() {
      return Boolean(this.Recognition);
    }

    stop() {
      this.active = false;
      if (this.recognition) {
        try {
          this.recognition.onresult = null;
          this.recognition.onerror = null;
          this.recognition.onend = null;
          this.recognition.abort();
        } catch {}
        this.recognition = null;
      }
    }

    startWakeLoop({ langCode, isEchoLocked, onWake, onError }) {
      this.stop();
      if (!this.Recognition) {
        onError && onError("SPEECH_UNAVAILABLE");
        return;
      }
      this.active = true;
      this.mode = "wake";

      const launch = () => {
        if (!this.active || document.hidden) return;
        const rec = new this.Recognition();
        this.recognition = rec;
        rec.lang = langCode || "en-IN";
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 2;

        rec.onresult = (event) => {
          if (isEchoLocked && isEchoLocked()) return;
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const transcript = res[0]?.transcript || "";
            const parsed = parseWakePhrase(transcript);
            if (parsed.matched && (res.isFinal || parsed.command.length === 0)) {
              this.stop();
              onWake(parsed.command, transcript);
              return;
            }
          }
        };

        rec.onerror = (ev) => {
          if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
            this.active = false;
            onError && onError("MIC_DENIED");
          } else if (ev.error === "network") {
            onError && onError("NETWORK_ERROR");
          }
        };

        rec.onend = () => {
          if (this.active && !document.hidden) {
            setTimeout(() => launch(), 450);
          }
        };

        try {
          rec.start();
        } catch {
          this.active = false;
        }
      };

      launch();
    }

    captureCommand({ langCode, isEchoLocked, onInterim, onFinal, onError }) {
      this.stop();
      if (!this.Recognition) {
        onError && onError("SPEECH_UNAVAILABLE");
        return;
      }
      this.active = true;
      this.mode = "command";
      const rec = new this.Recognition();
      this.recognition = rec;
      rec.lang = langCode || "en-IN";
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.stop();
          onError && onError("COMMAND_TIMEOUT");
        }
      }, 9500);

      rec.onresult = (event) => {
        if (isEchoLocked && isEchoLocked()) return;
        let text = "";
        let isFinal = false;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          text += event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) isFinal = true;
        }
        text = text.trim();
        if (!text) return;
        if (onInterim) onInterim(text);
        if (isFinal && !settled) {
          settled = true;
          clearTimeout(timer);
          this.stop();
          const stripped = parseWakePhrase(text);
          onFinal(stripped.matched ? stripped.command || text : text);
        }
      };

      rec.onerror = (ev) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.stop();
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          onError && onError("MIC_DENIED");
        } else if (ev.error === "no-speech" || ev.error === "aborted") {
          onError && onError("NO_SPEECH");
        } else {
          onError && onError("SPEECH_ERROR");
        }
      };

      rec.onend = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          onError && onError("NO_SPEECH");
        }
      };

      try {
        rec.start();
      } catch {
        clearTimeout(timer);
        settled = true;
        onError && onError("SPEECH_ERROR");
      }
    }
  }

  /**
   * Optional Picovoice Porcupine Web SDK adapter.
   * Zero hardcoded keys: only activates if workspace explicitly passes runtime key & keyword model.
   */
  class PorcupineWakeWordAdapter {
    constructor() {
      this.instance = null;
      this.active = false;
    }

    async tryStart(config, onWake) {
      if (!config || !config.accessKey || !config.keywordPath || !window.PorcupineWeb || !window.WebVoiceProcessor) {
        return false;
      }
      try {
        this.instance = await window.PorcupineWeb.PorcupineWorker.create(
          config.accessKey,
          { publicPath: config.keywordPath, label: "Hey Crivi" },
          (detection) => {
            if (detection && detection.index >= 0) onWake();
          }
        );
        await window.WebVoiceProcessor.WebVoiceProcessor.subscribe(this.instance);
        this.active = true;
        return true;
      } catch {
        return false;
      }
    }

    async stop() {
      if (!this.active) return;
      this.active = false;
      try {
        if (window.WebVoiceProcessor && this.instance) {
          await window.WebVoiceProcessor.WebVoiceProcessor.unsubscribe(this.instance);
        }
        if (this.instance && this.instance.release) await this.instance.release();
      } catch {}
      this.instance = null;
    }
  }

  class BackendCriviAiProvider {
    constructor() {
      this.sessionId = "crv_" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    }

    getAuthHeaders() {
      const headers = { "Content-Type": "application/json" };
      try {
        const jwt = localStorage.getItem("garaa-jwt");
        if (jwt) headers.Authorization = `Bearer ${jwt}`;
        const orgId = localStorage.getItem("garaa-org-id");
        if (orgId) headers["x-organization-id"] = orgId;
      } catch {}
      return headers;
    }

    async query({ utterance, language, pageContext, confirmedSensitiveAction }) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 11000);
      try {
        const res = await fetch("/api/v1/crivi/query", {
          method: "POST",
          headers: this.getAuthHeaders(),
          body: JSON.stringify({
            utterance,
            sessionId: this.sessionId,
            language: language || "auto",
            pageContext,
            confirmedSensitiveAction: Boolean(confirmedSensitiveAction)
          }),
          signal: controller.signal
        });
        if (res.status === 429) {
          return { ok: false, code: "RATE_LIMITED", message: "Too many requests right now. Please wait a moment." };
        }
        if (!res.ok) {
          return { ok: false, code: "BACKEND_ERROR", message: "Backend unavailable; using local assistant controls." };
        }
        const json = await res.json();
        return { ok: true, data: json.data };
      } catch {
        return { ok: false, code: "OFFLINE", message: "Backend server unreachable; using local assistant controls." };
      } finally {
        clearTimeout(timer);
      }
    }

    async confirmAction(action, approved, pageId) {
      try {
        await fetch("/api/v1/crivi/confirm-action", {
          method: "POST",
          headers: this.getAuthHeaders(),
          body: JSON.stringify({ sessionId: this.sessionId, action, approved, pageId })
        });
      } catch {}
    }

    async clearSession() {
      try {
        await fetch(`/api/v1/crivi/session/${encodeURIComponent(this.sessionId)}`, {
          method: "DELETE",
          headers: this.getAuthHeaders()
        });
      } catch {}
    }
  }

  window.CriviProviders = {
    parseWakePhrase,
    WebAudioVisualizer,
    SpeechSynthesisTtsProvider,
    WebSpeechEngine,
    PorcupineWakeWordAdapter,
    BackendCriviAiProvider
  };
})();
