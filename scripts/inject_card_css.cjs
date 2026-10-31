const fs = require('fs');
const path = require('path');

const cardCss = `
  /* ===== GARAA SHIELD Enterprise Futuristic Card Redesign ===== */
  .zl-plan-card-shield {
    position: relative !important;
    display: flex !important;
    flex-direction: column !important;
    text-align: left !important;
    border-radius: 28px !important;
    padding: 30px 24px 26px !important;
    background: #070810 !important;
    background-image: radial-gradient(circle at 85% 25%, rgba(147, 51, 234, 0.3) 0%, transparent 65%), url('/shield-card-visual.png') !important;
    background-size: cover !important;
    background-position: right center !important;
    background-repeat: no-repeat !important;
    border: 1.5px solid rgba(168, 85, 247, 0.5) !important;
    box-shadow: 0 16px 45px -10px rgba(124, 58, 237, 0.4), 0 0 35px rgba(147, 51, 234, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.25) !important;
    color: #f8fafc !important;
    overflow: hidden !important;
    transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1) !important;
  }
  .zl-plan-card-shield:hover,
  .zl-plan-card-shield.is-expanded {
    transform: translateY(-8px) scale(1.02) !important;
    border-color: rgba(192, 132, 252, 0.85) !important;
    box-shadow: 0 24px 60px -12px rgba(147, 51, 234, 0.65), 0 0 50px rgba(168, 85, 247, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.45) !important;
  }
  .zl-plan-card-shield::before {
    content: "" !important;
    position: absolute !important;
    top: 0; left: 0; right: 0 !important;
    height: 2px !important;
    background: linear-gradient(90deg, transparent, rgba(168, 85, 247, 0.95), rgba(192, 132, 252, 1), transparent) !important;
  }
  .zl-plan-card-shield::after {
    content: "" !important;
    position: absolute !important;
    inset: 0 !important;
    border-radius: 28px !important;
    background: radial-gradient(circle at 50% 0%, rgba(168, 85, 247, 0.18), transparent 70%) !important;
    pointer-events: none !important;
  }
  .zl-gs-top {
    display: flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    margin-bottom: 20px !important;
  }
  .zl-gs-brand {
    display: flex !important;
    align-items: center !important;
    gap: 10px !important;
  }
  .zl-gs-iconbox {
    width: 36px !important;
    height: 36px !important;
    border-radius: 10px !important;
    background: rgba(147, 51, 234, 0.25) !important;
    border: 1px solid rgba(168, 85, 247, 0.45) !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    box-shadow: 0 0 16px rgba(147, 51, 234, 0.4) !important;
  }
  .zl-gs-brand-title {
    font-size: 13.5px !important;
    font-weight: 800 !important;
    letter-spacing: 0.12em !important;
    color: #f8fafc !important;
    text-transform: uppercase !important;
  }
  .zl-gs-badge-active {
    display: inline-flex !important;
    align-items: center !important;
    gap: 6px !important;
    padding: 4px 12px !important;
    border-radius: 9999px !important;
    background: rgba(34, 197, 94, 0.15) !important;
    border: 1px solid rgba(34, 197, 94, 0.4) !important;
    color: #4ade80 !important;
    font-size: 12px !important;
    font-weight: 700 !important;
    letter-spacing: 0.04em !important;
  }
  .zl-gs-dot {
    width: 7px !important;
    height: 7px !important;
    border-radius: 50% !important;
    background: #22c55e !important;
    box-shadow: 0 0 8px #22c55e !important;
  }
  .zl-gs-hero-title {
    margin: 0 0 8px !important;
    font-size: 27px !important;
    font-weight: 800 !important;
    letter-spacing: -0.02em !important;
    line-height: 1.15 !important;
    color: #ffffff !important;
  }
  .zl-gs-hero-gradient {
    display: block !important;
    background: linear-gradient(135deg, #a855f7 0%, #c084fc 45%, #e879f9 100%) !important;
    -webkit-background-clip: text !important;
    -webkit-text-fill-color: transparent !important;
  }
  .zl-gs-tagline {
    font-size: 14px !important;
    font-weight: 700 !important;
    color: #f1f5f9 !important;
    margin-bottom: 4px !important;
  }
  .zl-gs-desc {
    font-size: 12.5px !important;
    line-height: 1.5 !important;
    color: #94a3b8 !important;
    margin-bottom: 18px !important;
  }
  .zl-gs-features-bar {
    display: grid !important;
    grid-template-columns: repeat(4, 1fr) !important;
    gap: 4px !important;
    background: rgba(15, 18, 30, 0.75) !important;
    border: 1px solid rgba(168, 85, 247, 0.25) !important;
    border-radius: 12px !important;
    padding: 10px 4px !important;
    margin-bottom: 18px !important;
    backdrop-filter: blur(8px) !important;
  }
  .zl-gs-feat-item {
    display: flex !important;
    flex-direction: column !important;
    align-items: center !important;
    text-align: center !important;
    gap: 4px !important;
    padding: 2px 2px !important;
  }
  .zl-gs-feat-item:not(:last-child) {
    border-right: 1px solid rgba(255, 255, 255, 0.08) !important;
  }
  .zl-gs-feat-icon {
    width: 18px !important;
    height: 18px !important;
    color: #c084fc !important;
  }
  .zl-gs-feat-label {
    font-size: 10px !important;
    font-weight: 600 !important;
    color: #cbd5e1 !important;
    line-height: 1.2 !important;
  }
  .zl-gs-btn-launch {
    width: 100% !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 8px !important;
    padding: 12px 20px !important;
    border-radius: 9999px !important;
    background: linear-gradient(135deg, #7c3aed 0%, #9333ea 50%, #a855f7 100%) !important;
    color: #ffffff !important;
    font-size: 13.5px !important;
    font-weight: 800 !important;
    letter-spacing: 0.05em !important;
    border: 1px solid rgba(255, 255, 255, 0.3) !important;
    box-shadow: 0 0 24px rgba(147, 51, 234, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.4) !important;
    cursor: pointer !important;
    text-decoration: none !important;
    transition: all 0.25s ease !important;
  }
  .zl-gs-btn-launch:hover {
    transform: translateY(-2px) !important;
    box-shadow: 0 0 32px rgba(168, 85, 247, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.6) !important;
  }
  .zl-gs-footer {
    display: flex !important;
    align-items: center !important;
    justify-content: flex-end !important;
    gap: 6px !important;
    margin-top: 10px !important;
    font-size: 11px !important;
    color: #94a3b8 !important;
    font-weight: 500 !important;
  }
  .zl-gs-sparkle {
    color: #c084fc !important;
    font-size: 12px !important;
  }
`;

[
  path.resolve(__dirname, '../frontend/index.html'),
  path.resolve(__dirname, '../index.html')
].forEach(filePath => {
  if (!fs.existsSync(filePath)) return;
  let html = fs.readFileSync(filePath, 'utf8');
  if (!html.includes('/* ===== GARAA SHIELD Enterprise Futuristic Card Redesign ===== */')) {
    html = html.replace('.zl-plan-card{', `${cardCss}\n  .zl-plan-card{`);
    fs.writeFileSync(filePath, html, 'utf8');
    console.log(`[OK] Injected card redesign CSS into ${path.basename(filePath)}`);
  } else {
    console.log(`[ALREADY_PRESENT] in ${path.basename(filePath)}`);
  }
});
