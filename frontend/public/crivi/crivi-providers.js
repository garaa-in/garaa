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

  const WAKE_WORD_PREFIX = "(?:hey|hi|ok|okay|hello|a|listen|yo|सुनो|अरे|हे|हाय)";
  const WAKE_NAME = "(?:crivi|crivee|crivey|crivy|krivi|kreevi|creevey|civi|sivi|nova|noah|buddy|kriti|kirti|creepy|stevie|steevy|tv|chibi|gravy)";
  const WAKE_CORE_REGEX = new RegExp(`(?:^|\\s)${WAKE_WORD_PREFIX}\\s+${WAKE_NAME}[\\s,.:!?-]*(.*)$`, "i");
  const BARE_CRIVI_REGEX = /^\s*(?:crivi|crivee|krivi|kreevi|civi|क्रिवी|क्रिव्ही)\b[\s,.:!?-]*(.*)$/i;
  const WAKE_DEVANAGARI_REGEX = /(?:^|\s)(?:(?:हे|हाय|सुनो|अरे|ओके)\s*)?(?:क्रिवी|क्रिव्ही|नोवा|बडी|क्रिमी)[\s,.:!?-]*(.*)$/i;
  const STOP_PHRASE_REGEX = /(?:stop|sleep|close|exit|pause|mute|shut|बंद|थांब|झोप)\s+(?:crivi|nova|buddy|assistant|क्रिवी|क्रिव्ही)/i;

  function parseWakePhrase(transcript) {
    const clean = String(transcript || "").trim();
    if (!clean) return { matched: false, command: "" };
    if (STOP_PHRASE_REGEX.test(clean)) return { matched: false, command: clean };
    const m = clean.match(WAKE_CORE_REGEX) || clean.match(WAKE_DEVANAGARI_REGEX) || clean.match(BARE_CRIVI_REGEX);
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

  function normalizeSpokenText(raw) {
    return String(raw || "")
      .replace(/[*#`_~>|]/g, " ")
      .replace(/\s*\([^)]*\)/g, "")
      .replace(/\bOCR\b/g, "O C R")
      .replace(/\bDPDP\b/g, "D P D P")
      .replace(/\bPDF\b/g, "P D F")
      .replace(/\bBSA\b/g, "B S A")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 650);
  }

  function decodeBase64ToBytes(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function decodeBase64ToBlob(b64, mimeType) {
    return new Blob([decodeBase64ToBytes(b64)], { type: mimeType || "audio/wav" });
  }

  class SpeechSynthesisTtsProvider {
    constructor() {
      this.synth = typeof window !== "undefined" ? window.speechSynthesis : null;
      this.speaking = false;
      this._speakId = 0;
      this.activeUtterance = null;
      this.echoGuardUntil = 0;
      this.fallbackTimer = null;
      this.earlyCheckTimer = null;
      this.activeAudio = null;
      this.activeAudioUrl = null;
      this.activeSource = null;
      this.playCtx = null;
      this.ttsAbort = null;
      this.ttsCache = new Map();
      this.neuralSupported = true;
      this.neuralCooldownUntil = 0;
      this.lastSpokenNorm = "";
      this.lastSpokenAt = 0;
      let savedVol = 0.52;
      let savedMuted = false;
      try {
        const rawVol = parseFloat(localStorage.getItem("crivi-volume"));
        if (!Number.isNaN(rawVol)) savedVol = Math.max(0, Math.min(1, rawVol));
        savedMuted = localStorage.getItem("crivi-muted") === "1";
      } catch {}
      this.volume = savedVol;
      this.muted = savedMuted;

      if (this.synth && typeof this.synth.getVoices === "function") {
        this.synth.getVoices();
        if ("onvoiceschanged" in this.synth) {
          this.synth.onvoiceschanged = () => {
            this.synth.getVoices();
          };
        }
      }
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
      return Boolean((typeof Audio !== "undefined") || (this.synth && typeof SpeechSynthesisUtterance !== "undefined"));
    }

    unlockAudio() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!this.playCtx || this.playCtx.state === "closed") {
          this.playCtx = new AudioCtx();
        }
        if (this.playCtx.state === "suspended") {
          this.playCtx.resume().catch(() => {});
        }
      } catch {}
    }

    isEchoLocked() {
      return (
        this.speaking ||
        Boolean(this.activeSource) ||
        Boolean(this.activeAudio && !this.activeAudio.paused) ||
        Boolean(this.synth && this.synth.speaking) ||
        Date.now() < this.echoGuardUntil
      );
    }

    isLikelyEcho(transcript) {
      if (this.isEchoLocked()) return true;
      if (!this.lastSpokenNorm || Date.now() - this.lastSpokenAt > 2600) return false;
      const cand = String(transcript || "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (!cand) return true;
      if (this.lastSpokenNorm.includes(cand) && cand.length >= 8) return true;
      const words = cand.split(" ").filter((w) => w.length >= 2);
      if (words.length < 3) return false;
      let hits = 0;
      for (const w of words) {
        if (this.lastSpokenNorm.includes(w)) hits++;
      }
      return hits / words.length >= 0.7;
    }

    scoreVoice(voice, targetLang) {
      if (!voice || !voice.name) return -1;
      const name = voice.name.toLowerCase();
      const vLang = (voice.lang || "").toLowerCase();
      let score = 0;

      // Exact language / locale priority
      if (targetLang === "hi") {
        if (vLang.startsWith("hi-in")) score += 80;
        else if (vLang.startsWith("hi")) score += 65;
        else if (vLang.startsWith("mr")) score += 45;
        else return -1;
      } else if (targetLang === "mr") {
        if (vLang.startsWith("mr-in")) score += 80;
        else if (vLang.startsWith("mr")) score += 65;
        else if (vLang.startsWith("hi")) score += 50; // Devanagari Hindi voice reads Marathi cleanly compared to English robot
        else return -1;
      } else {
        if (vLang.startsWith("en-in")) score += 75;
        else if (vLang.startsWith("en-us") || vLang.startsWith("en-gb")) score += 68;
        else if (vLang.startsWith("en")) score += 55;
        else return -1;
      }

      // Strongly prefer human Neural / Natural / Online / Google voices over robotic local SAPI5
      if (/natural|online|neural|wavenet|studio/.test(name)) score += 120;
      if (/google/.test(name)) score += 105;
      if (!voice.localService) score += 60;
      if (/neerja|swara|aarohi|ava|aria|jenny|sonia|natasha|rehaan|prabhat/.test(name)) score += 40;
      if (/david|ravi|mark|hemant/.test(name)) score -= 25;
      if (/heera|zira/.test(name)) score -= 10;
      return score;
    }

    pickVoice(lang) {
      if (!this.synth) return null;
      const voices = this.synth.getVoices() || [];
      let best = null;
      let bestScore = -1;
      for (const v of voices) {
        const sc = this.scoreVoice(v, lang);
        if (sc > bestScore) {
          bestScore = sc;
          best = v;
        }
      }
      return best;
    }

    async fetchNeuralWav(text, lang) {
      if (!this.neuralSupported || Date.now() < this.neuralCooldownUntil) return null;
      const cacheKey = `${lang}:${text}`;
      if (this.ttsCache.has(cacheKey)) {
        return this.ttsCache.get(cacheKey);
      }

      this.ttsAbort = new AbortController();
      const timeout = setTimeout(() => this.ttsAbort && this.ttsAbort.abort(), 7500);
      try {
        const res = await fetch("/api/v1/crivi/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language: lang || "en", voice: "Sulafat" }),
          signal: this.ttsAbort.signal
        });
        if (!res.ok) return null;
        const json = await res.json();
        const data = json && json.data;
        if (!data || !data.available || !data.audioBase64) {
          if (data && (data.reason === "AI_NOT_CONFIGURED" || data.reason === "AI_INVALID_KEY")) {
            this.neuralSupported = false;
          } else if (data && data.reason === "AI_QUOTA_EXCEEDED") {
            // Back off Neural TTS fetches for ~62s on free-tier per-minute quota limits
            this.neuralCooldownUntil = Date.now() + 62000;
          }
          return null;
        }
        const entry = { audioBase64: data.audioBase64, mimeType: data.mimeType || "audio/wav" };
        if (this.ttsCache.size > 16) {
          const firstKey = this.ttsCache.keys().next().value;
          this.ttsCache.delete(firstKey);
        }
        this.ttsCache.set(cacheKey, entry);
        return entry;
      } catch {
        return null;
      } finally {
        clearTimeout(timeout);
        this.ttsAbort = null;
      }
    }

    async prefetch(text, lang = "en") {
      const safeText = normalizeSpokenText(text);
      if (!safeText || !this.neuralSupported) return;
      try {
        await this.fetchNeuralWav(safeText, lang);
      } catch {}
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, Number(val)));
      if (this.volume > 0.01) this.muted = false;
      try {
        localStorage.setItem("crivi-volume", String(this.volume));
        localStorage.setItem("crivi-muted", this.muted ? "1" : "0");
      } catch {}
      if (this.activeAudio) {
        try { this.activeAudio.volume = this.muted ? 0 : this.volume; } catch {}
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      try { localStorage.setItem("crivi-muted", this.muted ? "1" : "0"); } catch {}
      if (this.muted) this.stop();
    }

    async playBoostedAudioBuffer(b64, onFinish, opId) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      try {
        if (!this.playCtx || this.playCtx.state === "closed") {
          this.playCtx = new AudioCtx();
        }
        if (this.playCtx.state === "suspended") {
          await Promise.race([
            this.playCtx.resume(),
            new Promise((resolve) => setTimeout(resolve, 450))
          ]);
        }
        if (this.playCtx.state !== "running") return false;
        const bytes = decodeBase64ToBytes(b64);
        const audioBuf = await this.playCtx.decodeAudioData(bytes.buffer.slice(0));
        if (!this.speaking || (opId !== undefined && opId !== this._speakId)) return true;

        const src = this.playCtx.createBufferSource();
        src.buffer = audioBuf;

        // Clean studio leveling at comfortable user-controlled volume
        const comp = this.playCtx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 12;
        comp.ratio.value = 3;
        comp.attack.value = 0.003;
        comp.release.value = 0.16;

        const gain = this.playCtx.createGain();
        gain.gain.value = this.muted ? 0 : Math.max(0.05, Math.min(1.2, this.volume * 0.95));

        src.connect(comp);
        comp.connect(gain);
        gain.connect(this.playCtx.destination);

        this.activeSource = src;
        this.fallbackTimer = setTimeout(
          () => onFinish(420),
          Math.min(28000, Math.max(1500, Math.ceil((audioBuf.duration || 5) * 1000) + 1100))
        );
        src.onended = () => {
          if (this.activeSource === src) this.activeSource = null;
          onFinish(420);
        };
        src.start(0);
        return true;
      } catch {
        return false;
      }
    }

    async speak(text, lang = "en", hooks = {}) {
      this.stop();
      const myOp = this._speakId;
      const safeText = normalizeSpokenText(text);
      if (this.muted || this.volume <= 0.01 || !this.isSupported() || !safeText) {
        if (hooks.onEnd) hooks.onEnd();
        return;
      }

      let settled = false;
      const finish = (guardMs = 420) => {
        if (settled || myOp !== this._speakId) return;
        settled = true;
        this.clearTimers();
        if (this.activeSource) {
          try {
            this.activeSource.onended = null;
            this.activeSource.stop();
            this.activeSource.disconnect();
          } catch {}
          this.activeSource = null;
        }
        if (this.activeAudioUrl) {
          try { URL.revokeObjectURL(this.activeAudioUrl); } catch {}
          this.activeAudioUrl = null;
        }
        this.activeAudio = null;
        this.activeUtterance = null;
        this.speaking = false;
        this.lastSpokenAt = Date.now();
        this.echoGuardUntil = Date.now() + guardMs;
        if (hooks.onEnd) hooks.onEnd();
      };

      this.speaking = true;
      this.lastSpokenNorm = String(safeText).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
      this.lastSpokenAt = Date.now();
      if (hooks.onStart) hooks.onStart();

      // 1. Instant cached Neural audio (0ms wait — plays if already prefetched, e.g. welcome greeting)
      const cacheKey = `${lang}:${safeText}`;
      const cachedNeural = this.ttsCache.get(cacheKey);
      if (cachedNeural) {
        const playedBoosted = await this.playBoostedAudioBuffer(cachedNeural.audioBase64, finish, myOp);
        if (myOp !== this._speakId || settled) return;
        if (playedBoosted) return;
      }

      // 2. Start speaking synchronously in 0ms alongside UI writing — zero 3-second server TTS lag!
      this.speakWithBrowserFallback(safeText, lang, finish, myOp);
    }

    speakWithBrowserFallback(safeText, lang, finish, opId) {
      if (!this.synth || typeof SpeechSynthesisUtterance === "undefined") {
        finish(0);
        return;
      }
      try {
        try { this.synth.cancel(); } catch {}
        const utt = new SpeechSynthesisUtterance(safeText);
        this.activeUtterance = utt;
        utt.lang = lang === "hi" ? "hi-IN" : lang === "mr" ? "mr-IN" : "en-IN";
        const voice = this.pickVoice(lang);
        if (voice) utt.voice = voice;
        utt.volume = Math.max(0, Math.min(1, this.volume));
        utt.rate = 1.03;
        utt.pitch = 1.0;

        utt.onend = () => {
          if (opId === undefined || opId === this._speakId) finish(350);
        };
        utt.onerror = () => {
          if (opId === undefined || opId === this._speakId) finish(180);
        };
        this.synth.speak(utt);

        this.earlyCheckTimer = setTimeout(() => {
          if (this.speaking && (opId === undefined || opId === this._speakId) && this.synth && !this.synth.speaking && !this.synth.pending) {
            finish(180);
          }
        }, 550);
        this.fallbackTimer = setTimeout(() => {
          if (opId === undefined || opId === this._speakId) finish(300);
        }, Math.min(13000, Math.max(2400, safeText.length * 75)));
      } catch {
        finish(0);
      }
    }

    stop() {
      this._speakId++;
      this.clearTimers();
      if (this.ttsAbort) {
        try { this.ttsAbort.abort(); } catch {}
        this.ttsAbort = null;
      }
      if (this.activeSource) {
        try {
          this.activeSource.onended = null;
          this.activeSource.stop(0);
          this.activeSource.disconnect();
        } catch {}
        this.activeSource = null;
      }
      if (this.activeAudio) {
        try {
          this.activeAudio.onended = null;
          this.activeAudio.onerror = null;
          this.activeAudio.pause();
          this.activeAudio.src = "";
        } catch {}
        this.activeAudio = null;
      }
      if (this.activeAudioUrl) {
        try { URL.revokeObjectURL(this.activeAudioUrl); } catch {}
        this.activeAudioUrl = null;
      }
      if (this.activeUtterance) {
        try {
          this.activeUtterance.onend = null;
          this.activeUtterance.onerror = null;
        } catch {}
        this.activeUtterance = null;
      }
      try {
        if (this.synth) {
          this.synth.cancel();
        }
      } catch {}
      this.speaking = false;
      this.lastSpokenAt = Date.now();
      this.echoGuardUntil = Date.now() + 150;
    }
  }

  class WebSpeechEngine {
    constructor() {
      this.Recognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;
      this.recognition = null;
      this.active = false;
      this.mode = "idle"; // wake | command | continuous
      this._opId = 0;
      this.restartTimer = null;
      this.startTimer = null;
      this.wakeFlushTimer = null;
      this.stallFlushTimer = null;
    }

    isSupported() {
      return Boolean(this.Recognition);
    }

    stop() {
      this._opId++;
      this.active = false;
      if (this.restartTimer) {
        clearTimeout(this.restartTimer);
        this.restartTimer = null;
      }
      if (this.startTimer) {
        clearTimeout(this.startTimer);
        this.startTimer = null;
      }
      if (this.wakeFlushTimer) {
        clearTimeout(this.wakeFlushTimer);
        this.wakeFlushTimer = null;
      }
      if (this.stallFlushTimer) {
        clearTimeout(this.stallFlushTimer);
        this.stallFlushTimer = null;
      }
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

    startWakeLoop({ langCode, isEchoLocked, onStart, onWake, onError }) {
      this.stop();
      if (!this.Recognition) {
        onError && onError("SPEECH_UNAVAILABLE");
        return;
      }
      const op = this._opId;
      this.active = true;
      this.mode = "wake";

      const launch = () => {
        if (!this.active || this._opId !== op || document.hidden) return;
        const rec = new this.Recognition();
        this.recognition = rec;
        rec.lang = langCode || "en-IN";
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 3;

        let latestWake = null;

        rec.onstart = () => {
          if (this._opId === op && onStart) onStart();
        };

        rec.onresult = (event) => {
          if (this._opId !== op) return;
          if (isEchoLocked && isEchoLocked()) return;
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            for (let altIdx = 0; altIdx < res.length; altIdx++) {
              const transcript = res[altIdx]?.transcript || "";
              const parsed = parseWakePhrase(transcript);
              if (!parsed.matched) continue;

              if (res.isFinal) {
                if (this.wakeFlushTimer) {
                  clearTimeout(this.wakeFlushTimer);
                  this.wakeFlushTimer = null;
                }
                this.stop();
                onWake(parsed.command, transcript);
                return;
              }

              // Snappy flush window so inline commands trigger quickly after pause
              latestWake = { command: parsed.command, transcript };
              if (this.wakeFlushTimer) clearTimeout(this.wakeFlushTimer);
              this.wakeFlushTimer = setTimeout(() => {
                if (this._opId === op && latestWake) {
                  const payload = latestWake;
                  latestWake = null;
                  this.stop();
                  onWake(payload.command, payload.transcript);
                }
              }, parsed.command.length > 0 ? 360 : 520);
              return;
            }
          }
        };

        rec.onerror = (ev) => {
          if (this._opId !== op) return;
          if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
            this.active = false;
            onError && onError("MIC_DENIED");
          } else if (ev.error === "network") {
            onError && onError("NETWORK_ERROR");
          } else if (ev.error === "audio-capture") {
            onError && onError("AUDIO_CAPTURE");
          }
        };

        rec.onend = () => {
          if (this.active && this._opId === op && !document.hidden) {
            this.restartTimer = setTimeout(() => launch(), 280);
          }
        };

        try {
          rec.start();
        } catch {
          if (this.active && this._opId === op) {
            this.restartTimer = setTimeout(() => launch(), 450);
          }
        }
      };

      // Allow any prior SpeechRecognition session 90ms to release mic hardware cleanly
      this.startTimer = setTimeout(() => launch(), 90);
    }

    startContinuousCommandLoop({ langCode, isEchoLocked, isLikelyEcho, onStart, onInterim, onCommand, onError, onMicContention }) {
      this.stop();
      if (!this.Recognition) {
        onError && onError("SPEECH_UNAVAILABLE");
        return;
      }
      const op = this._opId;
      this.active = true;
      this.mode = "continuous";
      let restartDelay = 220;
      let contentionRetried = false;

      const dispatchTranscript = (rawText) => {
        if (this._opId !== op) return false;
        const clean = String(rawText || "").trim();
        if (!clean || (isLikelyEcho && isLikelyEcho(clean))) return false;
        const parsed = parseWakePhrase(clean);
        const cmd = parsed.matched ? parsed.command : clean;
        if (parsed.matched && !cmd) {
          this.stop();
          onCommand && onCommand({ command: "", wakeOnly: true, raw: clean });
          return true;
        }
        const compact = cmd.replace(/[\s.,!?'"-]/g, "");
        if (compact.length < 2 || /^(?:uh+|um+|hm+|ah+|oh+|er+)$/i.test(cmd)) {
          return false;
        }
        this.stop();
        onCommand && onCommand({ command: cmd, wakeOnly: false, raw: clean });
        return true;
      };

      const launch = () => {
        if (!this.active || this._opId !== op || document.hidden) return;
        if (isEchoLocked && isEchoLocked()) {
          this.restartTimer = setTimeout(() => launch(), 250);
          return;
        }
        const rec = new this.Recognition();
        this.recognition = rec;
        rec.lang = langCode || "en-IN";
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 2;

        let consumedIdx = 0;
        let lastInterim = "";

        rec.onstart = () => {
          restartDelay = 220;
          contentionRetried = false;
          if (this._opId === op && onStart) onStart();
        };

        rec.onresult = (event) => {
          if (this._opId !== op) return;
          if (isEchoLocked && isEchoLocked()) {
            consumedIdx = event.results.length;
            if (this.stallFlushTimer) {
              clearTimeout(this.stallFlushTimer);
              this.stallFlushTimer = null;
            }
            return;
          }

          let interimChunk = "";
          const startIdx = Math.max(consumedIdx, event.resultIndex || 0);
          for (let i = startIdx; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = (res[0]?.transcript || "").trim();
            if (res.isFinal) {
              consumedIdx = i + 1;
              if (this.stallFlushTimer) {
                clearTimeout(this.stallFlushTimer);
                this.stallFlushTimer = null;
              }
              lastInterim = "";
              if (piece && dispatchTranscript(piece)) return;
            } else if (piece) {
              interimChunk += (interimChunk ? " " : "") + piece;
            }
          }

          if (interimChunk) {
            if (isLikelyEcho && isLikelyEcho(interimChunk)) return;
            const parsed = parseWakePhrase(interimChunk);
            const shown = parsed.matched ? (parsed.command || interimChunk) : interimChunk;
            if (onInterim && shown) onInterim(shown);

            if (interimChunk !== lastInterim && shown.replace(/[\s.,!?'"-]/g, "").length >= 2) {
              lastInterim = interimChunk;
              if (this.stallFlushTimer) clearTimeout(this.stallFlushTimer);
              this.stallFlushTimer = setTimeout(() => {
                if (this._opId === op && lastInterim) {
                  const candidate = lastInterim;
                  lastInterim = "";
                  dispatchTranscript(candidate);
                }
              }, 1350);
            }
          }
        };

        rec.onerror = (ev) => {
          if (this.stallFlushTimer) {
            clearTimeout(this.stallFlushTimer);
            this.stallFlushTimer = null;
          }
          if (this._opId !== op) return;
          if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
            this.active = false;
            onError && onError("MIC_DENIED");
          } else if (ev.error === "audio-capture") {
            if (!contentionRetried) {
              contentionRetried = true;
              onMicContention && onMicContention();
            }
            restartDelay = Math.min(2400, restartDelay * 2);
            onError && onError("AUDIO_CAPTURE");
          } else if (ev.error === "network") {
            restartDelay = 2500;
            onError && onError("NETWORK_ERROR");
          }
          // For "no-speech" / "aborted", stay quiet and let onend re-arm listening smoothly
        };

        rec.onend = () => {
          if (this.stallFlushTimer) {
            clearTimeout(this.stallFlushTimer);
            this.stallFlushTimer = null;
          }
          if (this.recognition === rec) this.recognition = null;
          if (this.active && this._opId === op && !document.hidden) {
            this.restartTimer = setTimeout(() => launch(), restartDelay);
          }
        };

        try {
          rec.start();
        } catch {
          if (this.active && this._opId === op) {
            this.restartTimer = setTimeout(() => launch(), 420);
          }
        }
      };

      this.startTimer = setTimeout(() => launch(), 130);
    }

    captureCommand({ langCode, isEchoLocked, onInterim, onFinal, onError, onMicContention }) {
      this.stop();
      if (!this.Recognition) {
        onError && onError("SPEECH_UNAVAILABLE");
        return;
      }
      const op = this._opId;
      this.active = true;
      this.mode = "command";
      let contentionRetried = false;

      const beginCapture = () => {
        if (this._opId !== op) return;
        const rec = new this.Recognition();
        this.recognition = rec;
        rec.lang = langCode || "en-IN";
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 2;

        let settled = false;
        const timer = setTimeout(() => {
          if (!settled && this._opId === op) {
            settled = true;
            this.stop();
            onError && onError("COMMAND_TIMEOUT");
          }
        }, 10500);

        rec.onresult = (event) => {
          if (this._opId !== op) return;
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
          if (settled || this._opId !== op) return;
          settled = true;
          clearTimeout(timer);
          if (this.recognition === rec) this.recognition = null;

          if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
            this.stop();
            onError && onError("MIC_DENIED");
          } else if ((ev.error === "audio-capture" || ev.error === "aborted") && !contentionRetried) {
            // Release any overlapping getUserMedia stream holding Windows/Bluetooth mic lock and retry once
            contentionRetried = true;
            onMicContention && onMicContention();
            this.startTimer = setTimeout(() => beginCapture(), 220);
          } else if (ev.error === "no-speech" || ev.error === "aborted") {
            this.stop();
            onError && onError("NO_SPEECH");
          } else if (ev.error === "network") {
            this.stop();
            onError && onError("NETWORK_ERROR");
          } else {
            this.stop();
            onError && onError("SPEECH_ERROR");
          }
        };

        rec.onend = () => {
          if (!settled && this._opId === op) {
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
          this.stop();
          onError && onError("SPEECH_ERROR");
        }
      };

      this.startTimer = setTimeout(() => beginCapture(), 140);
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
