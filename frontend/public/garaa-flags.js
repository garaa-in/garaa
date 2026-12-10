(() => {
  if (typeof window === "undefined") return;

  const FLAG_SPEC = {
    US: (h) => [
      h("rect", { width: 24, height: 18, rx: 3, fill: "#ffffff" }),
      h("rect", { width: 24, height: 2.57, y: 0, fill: "#b91c1c" }),
      h("rect", { width: 24, height: 2.57, y: 5.14, fill: "#b91c1c" }),
      h("rect", { width: 24, height: 2.57, y: 10.28, fill: "#b91c1c" }),
      h("rect", { width: 24, height: 2.58, y: 15.42, fill: "#b91c1c" }),
      h("rect", { width: 11, height: 10.3, rx: 1, fill: "#1e3a8a" }),
      h("circle", { cx: 3.2, cy: 3.1, r: 0.75, fill: "#ffffff" }),
      h("circle", { cx: 7.5, cy: 3.1, r: 0.75, fill: "#ffffff" }),
      h("circle", { cx: 5.35, cy: 5.2, r: 0.75, fill: "#ffffff" }),
      h("circle", { cx: 3.2, cy: 7.3, r: 0.75, fill: "#ffffff" }),
      h("circle", { cx: 7.5, cy: 7.3, r: 0.75, fill: "#ffffff" }),
    ],
    IN: (h) => [
      h("rect", { width: 24, height: 6, y: 0, fill: "#f97316" }),
      h("rect", { width: 24, height: 6, y: 6, fill: "#ffffff" }),
      h("rect", { width: 24, height: 6, y: 12, fill: "#15803d" }),
      h("circle", { cx: 12, cy: 9, r: 2.2, fill: "none", stroke: "#1d4ed8", strokeWidth: 0.9 }),
      h("circle", { cx: 12, cy: 9, r: 0.55, fill: "#1d4ed8" }),
    ],
    FR: (h) => [
      h("rect", { width: 8, height: 18, x: 0, fill: "#1d4ed8" }),
      h("rect", { width: 8, height: 18, x: 8, fill: "#ffffff" }),
      h("rect", { width: 8, height: 18, x: 16, fill: "#dc2626" }),
    ],
    DE: (h) => [
      h("rect", { width: 24, height: 6, y: 0, fill: "#111827" }),
      h("rect", { width: 24, height: 6, y: 6, fill: "#dc2626" }),
      h("rect", { width: 24, height: 6, y: 12, fill: "#facc15" }),
    ],
    ES: (h) => [
      h("rect", { width: 24, height: 4.5, y: 0, fill: "#dc2626" }),
      h("rect", { width: 24, height: 9, y: 4.5, fill: "#facc15" }),
      h("rect", { width: 24, height: 4.5, y: 13.5, fill: "#dc2626" }),
      h("rect", { width: 3.2, height: 4.4, x: 5.5, y: 6.8, rx: 0.8, fill: "#b91c1c" }),
    ],
    PT: (h) => [
      h("rect", { width: 9.5, height: 18, x: 0, fill: "#15803d" }),
      h("rect", { width: 14.5, height: 18, x: 9.5, fill: "#dc2626" }),
      h("circle", { cx: 9.5, cy: 9, r: 3.1, fill: "#facc15" }),
      h("circle", { cx: 9.5, cy: 9, r: 1.7, fill: "#ffffff" }),
    ],
    IT: (h) => [
      h("rect", { width: 8, height: 18, x: 0, fill: "#15803d" }),
      h("rect", { width: 8, height: 18, x: 8, fill: "#ffffff" }),
      h("rect", { width: 8, height: 18, x: 16, fill: "#dc2626" }),
    ],
    NL: (h) => [
      h("rect", { width: 24, height: 6, y: 0, fill: "#b91c1c" }),
      h("rect", { width: 24, height: 6, y: 6, fill: "#ffffff" }),
      h("rect", { width: 24, height: 6, y: 12, fill: "#1d4ed8" }),
    ],
    SA: (h) => [
      h("rect", { width: 24, height: 18, fill: "#15803d" }),
      h("rect", { x: 5.5, y: 6.2, width: 13, height: 2.2, rx: 1, fill: "#ffffff" }),
      h("rect", { x: 6.5, y: 11, width: 11, height: 1.3, rx: 0.65, fill: "#ffffff" }),
    ],
    RU: (h) => [
      h("rect", { width: 24, height: 6, y: 0, fill: "#ffffff" }),
      h("rect", { width: 24, height: 6, y: 6, fill: "#1d4ed8" }),
      h("rect", { width: 24, height: 6, y: 12, fill: "#dc2626" }),
    ],
    TR: (h) => [
      h("rect", { width: 24, height: 18, fill: "#dc2626" }),
      h("circle", { cx: 9.5, cy: 9, r: 4.1, fill: "#ffffff" }),
      h("circle", { cx: 10.9, cy: 9, r: 3.3, fill: "#dc2626" }),
      h("circle", { cx: 15.2, cy: 9, r: 1.3, fill: "#ffffff" }),
    ],
    JP: (h) => [
      h("rect", { width: 24, height: 18, fill: "#ffffff" }),
      h("circle", { cx: 12, cy: 9, r: 4.5, fill: "#dc2626" }),
    ],
    KR: (h) => [
      h("rect", { width: 24, height: 18, fill: "#ffffff" }),
      h("path", { d: "M12 5a4 4 0 0 1 0 8a2 2 0 0 1 0-4a2 2 0 0 0 0-4Z", fill: "#dc2626" }),
      h("path", { d: "M12 13a4 4 0 0 1 0-8a2 2 0 0 0 0 4a2 2 0 0 1 0 4Z", fill: "#1d4ed8" }),
      h("rect", { x: 4, y: 3.5, width: 3.2, height: 0.9, fill: "#111827", transform: "rotate(-35 5.6 4)" }),
      h("rect", { x: 16.8, y: 13.5, width: 3.2, height: 0.9, fill: "#111827", transform: "rotate(-35 18.4 14)" }),
    ],
    CN: (h) => [
      h("rect", { width: 24, height: 18, fill: "#dc2626" }),
      h("circle", { cx: 5.5, cy: 5.2, r: 2.1, fill: "#facc15" }),
      h("circle", { cx: 9.2, cy: 3.2, r: 0.75, fill: "#facc15" }),
      h("circle", { cx: 10.5, cy: 5.2, r: 0.75, fill: "#facc15" }),
      h("circle", { cx: 9.8, cy: 7.4, r: 0.75, fill: "#facc15" }),
      h("circle", { cx: 7.8, cy: 8.6, r: 0.75, fill: "#facc15" }),
    ],
  };

  function renderFlagElement(h, iso, width = 22) {
    const code = String(iso || "US").toUpperCase();
    const shapes = (FLAG_SPEC[code] || FLAG_SPEC.US)(h);
    const height = Math.round((width * 18) / 24);
    const clipId = `crivex-flag-clip-${code}-${width}`;
    return h(
      "svg",
      {
        width,
        height,
        viewBox: "0 0 24 18",
        fill: "none",
        "aria-hidden": "true",
        className: "shrink-0 rounded-[3px] shadow-[0_0_0_1px_rgba(15,23,42,0.14)]",
        style: { display: "inline-block", verticalAlign: "middle" },
      },
      h("defs", null, h("clipPath", { id: clipId }, h("rect", { width: 24, height: 18, rx: 3 }))),
      h("g", { clipPath: `url(#${clipId})` }, ...shapes)
    );
  }

  let translateLoadPromise = null;

  function ensureGoogleTranslateLoaded() {
    if (window.google && window.google.translate && window.google.translate.TranslateElement) {
      if (!document.querySelector(".goog-te-combo") && typeof window.googleTranslateElementInit === "function") {
        try { window.googleTranslateElementInit(); } catch {}
      }
      return Promise.resolve(true);
    }
    if (translateLoadPromise) return translateLoadPromise;
    translateLoadPromise = new Promise((resolve) => {
      const prevInit = window.googleTranslateElementInit;
      window.googleTranslateElementInit = function () {
        try {
          if (typeof prevInit === "function") prevInit();
          else {
            new window.google.translate.TranslateElement(
              {
                pageLanguage: "en",
                includedLanguages: "en,hi,gu,bn,mr,ta,te,kn,ml,pa,ur,de,fr,es,it,pt,nl,ja,ko,zh-CN,ar,ru,tr",
                autoDisplay: false,
              },
              "google_translate_element"
            );
          }
        } catch {}
        resolve(true);
      };

      const existing = Array.from(document.scripts).find((s) => (s.src || "").includes("translate.google.com/translate_a/element.js"));
      if (existing) {
        setTimeout(() => resolve(!!document.querySelector(".goog-te-combo")), 1800);
        return;
      }
      const script = document.createElement("script");
      script.async = true;
      script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
      setTimeout(() => resolve(!!document.querySelector(".goog-te-combo")), 4500);
    });
    return translateLoadPromise;
  }

  function applyCookieAcrossDomains(value, clear) {
    const expiry = clear ? "expires=Thu, 01 Jan 1970 00:00:00 UTC;" : "";
    const host = (window.location && window.location.hostname) || "";
    const candidates = [host];
    if (host && host.includes(".") && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      const parts = host.split(".");
      candidates.push("." + host);
      if (parts.length > 2) {
        candidates.push("." + parts.slice(-2).join("."));
      }
    }
    document.cookie = `googtrans=${value}; ${expiry} path=/; SameSite=Lax`;
    document.cookie = `googtrans=${value}; ${expiry}`;
    for (const domain of candidates) {
      if (!domain) continue;
      try {
        document.cookie = `googtrans=${value}; ${expiry} path=/; domain=${domain}; SameSite=Lax`;
      } catch {}
    }
  }

  function setLanguageCookie(lang) {
    const target = lang || "en";
    try {
      localStorage.setItem("garaa-language", target);
    } catch {}
    // Always clear any stale host/apex googtrans cookies first so duplicates never shadow new language
    applyCookieAcrossDomains("", true);
    if (target !== "en") {
      applyCookieAcrossDomains(`/en/${target}`, false);
    }
    document.documentElement.lang = target;
  }

  // Sync cookie early before Google Translate script runs on reload
  try {
    const earlySaved = localStorage.getItem("garaa-language") || "en";
    if (earlySaved && earlySaved !== "en") {
      setLanguageCookie(earlySaved);
    }
  } catch {}

  async function waitForComboOption(targetLang, timeoutMs = 4000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const combo = document.querySelector(".goog-te-combo");
      if (combo && combo.options && combo.options.length > 1) {
        const hasOption = targetLang === "en" || Array.from(combo.options).some((opt) => opt.value === targetLang);
        if (hasOption) return combo;
      }
      await new Promise((r) => setTimeout(r, 140));
    }
    return null;
  }

  async function changeSiteLanguage(lang) {
    const target = lang || "en";
    const wasTranslated =
      document.documentElement.classList.contains("translated-ltr") ||
      document.documentElement.classList.contains("translated-rtl") ||
      Boolean(document.querySelector("font[dir], .goog-te-banner-frame"));

    setLanguageCookie(target);

    if (target === "en") {
      if (wasTranslated) {
        window.location.reload();
      }
      return;
    }

    // Switching from one non-English language directly to another works most reliably from a clean English DOM
    if (wasTranslated) {
      window.location.reload();
      return;
    }

    await ensureGoogleTranslateLoaded();
    const combo = await waitForComboOption(target, 4200);
    if (combo) {
      combo.value = target;
      combo.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }

    window.location.reload();
  }

  // Eagerly initialize & apply saved non-English language on boot
  window.addEventListener("load", () => {
    let saved = "en";
    try { saved = localStorage.getItem("garaa-language") || "en"; } catch {}
    if (saved && saved !== "en") {
      setLanguageCookie(saved);
      ensureGoogleTranslateLoaded().then(async () => {
        const combo = await waitForComboOption(saved, 4200);
        if (combo && combo.value !== saved) {
          combo.value = saved;
          combo.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    }
  });

  window.GaraaFlagElement = renderFlagElement;
  window.GaraaLanguageEngine = {
    setLanguageCookie,
    changeSiteLanguage,
    ensureGoogleTranslateLoaded,
  };
})();
