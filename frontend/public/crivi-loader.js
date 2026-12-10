/**
 * Lightweight Crivi AI Lazy Loader (~3KB).
 * Keeps initial Crivex page load fast; loads full voice & waveform bundles only on demand.
 */
(() => {
  if (typeof window === "undefined" || window.__criviLoaderInit) return;
  window.__criviLoaderInit = true;

  let loaded = false;
  let loadingPromise = null;

  function loadCss(href) {
    if (document.querySelector(`link[href^="${href}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `${href}?v=crivi-2`;
    document.head.appendChild(link);
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `${src}?v=crivi-2`;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Failed to load " + src));
      document.head.appendChild(s);
    });
  }

  async function ensureCriviLoaded(autoAction) {
    if (loaded && window.CriviAssistantInstance) {
      if (autoAction === "enableVoice") window.CriviAssistantInstance.enableVoiceAssistant(false);
      else if (autoAction === "toggle") {
        window.CriviAssistantInstance.panelOpen = true;
        window.CriviAssistantInstance.setState("idle");
      }
      return window.CriviAssistantInstance;
    }
    if (!loadingPromise) {
      loadCss("/crivi/crivi.css");
      loadingPromise = loadScript("/crivi/crivi-providers.js")
        .then(() => loadScript("/crivi/crivi-assistant.js"))
        .then(() => {
          loaded = true;
          const placeholder = document.getElementById("crivi-lazy-launcher");
          if (placeholder && placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
          return window.CriviAssistantInstance;
        });
    }
    const inst = await loadingPromise;
    if (autoAction === "enableVoice") inst.enableVoiceAssistant(false);
    else if (autoAction === "toggle") {
      inst.panelOpen = true;
      if (!inst.reply) {
        inst.reply = "Hey! I'm Crivi, your intelligent verification assistant. Click Enable Microphone or ask anything below.";
      }
      inst.setState("idle");
    }
    return inst;
  }

  function mountMinimalLauncher() {
    if (document.getElementById("crivi-lazy-launcher") || document.getElementById("crivi-root")) return;
    loadCss("/crivi/crivi.css");
    const wrap = document.createElement("div");
    wrap.id = "crivi-lazy-launcher";
    wrap.className = "notranslate";
    wrap.setAttribute("translate", "no");
    wrap.innerHTML = `
      <button type="button" id="crivi-boot-enable" class="crivi-enable-pill">Enable Voice</button>
      <button type="button" id="crivi-boot-mascot" class="crivi-mascot-btn" aria-label="Open Crivi AI" title="Open Crivi AI (Ctrl+Shift+C)">
        <img src="/crivi-mascot.png" alt="Crivi AI Mascot" />
        <span class="crivi-status-dot"></span>
      </button>
    `;
    document.body.appendChild(wrap);
    document.getElementById("crivi-boot-enable").addEventListener("click", () => ensureCriviLoaded("enableVoice"));
    document.getElementById("crivi-boot-mascot").addEventListener("click", () => ensureCriviLoaded("toggle"));
  }

  window.addEventListener("DOMContentLoaded", mountMinimalLauncher);
  if (document.readyState !== "loading") mountMinimalLauncher();

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      ensureCriviLoaded("toggle");
    }
  });

  window.loadCriviAssistant = ensureCriviLoaded;
})();
