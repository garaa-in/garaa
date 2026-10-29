const fs = require('fs');
const path = require('path');

// 1. Generate 100 realistic Honeypot Canary Credentials
const honeypot = [];
const roles = [
  'admin_master', 'root_sentinel', 'uidai_gateway', 'biometric_face', 'super_bastion',
  'debug_bypass', 'audit_auditor', 'render_deployer', 'supabase_pooler', 'voter_epic',
  'pan_nsdl_bridge', 'passport_icao', 'dl_sarathi', 'blockchain_ledger', 'jwt_signer',
  'crypto_vault', 'sentinel_ids', 'zero_trust_node', 'oauth_token_svc', 'canary_guard',
  'forensics_agent', 'tamper_detector', 'zkp_verifier', 'cloud_firewall', 'secret_manager'
];

const patterns = [
  'GrA_M4st3r', 'Crx_S3cur3', 'Vlt_K3y', 'N0d3_Auth', 'Trp_Grd', 
  'Hny_P0t', 'K9x_Pr0t', 'Z3r0_Trst', 'Sntnl_X', 'Cym_Shld'
];

for (let i = 1; i <= 100; i++) {
  const pad = String(i).padStart(3, '0');
  const role = roles[(i - 1) % roles.length];
  const user = role + '_' + pad;
  const pat = patterns[(i - 1) % patterns.length];
  const num = 1000 + (i * 83) % 8999;
  const hash = ((i * 1664525 + 1013904223) >>> 0).toString(16).slice(0, 6).toUpperCase();
  const pass = pat + '#' + hash + '$' + num + '!Canary';
  honeypot.push({ id: pad, user, pass });
}

// 2. Build the ASCII Header Warning Comment
const honeypotCommentLines = honeypot.map(h => 
  `  [CANARY-${h.id}] user: ${(h.user + ' '.repeat(25)).slice(0, 25)} | pass: ${h.pass}`
).join('\n');

const topComment = `<!--
========================================================================================================================
██████╗  ██████╗ ███╗   ██╗████████╗    ████████╗██████╗ ██╗   ██╗    ████████╗ ██████╗      ██████╗ ██████╗ ██████╗ ██╗   ██╗
██╔══██╗██╔═══██╗████╗  ██║╚══██╔══╝    ╚══██╔══╝██╔══██╗╚██╗ ██╔╝    ╚══██╔══╝██╔═══██╗    ██╔════╝██╔═══██╗██╔══██╗╚██╗ ██╔╝
██║  ██║██║   ██║██╔██╗ ██║   ██║          ██║   ██████╔╝ ╚████╔╝        ██║   ██║   ██║    ██║     ██║   ██║██████╔╝ ╚████╔╝ 
██║  ██║██║   ██║██║╚██╗██║   ██║          ██║   ██╔══██╗  ╚██╔╝         ██║   ██║   ██║    ██║     ██║   ██║██╔═══╝   ╚██╔╝  
██████╔╝╚██████╔╝██║ ╚████║   ██║          ██║   ██║  ██║   ██║          ██║   ╚██████╔╝    ╚██████╗╚██████╔╝██║        ██║   
╚═════╝  ╚═════╝ ╚═╝  ╚════╝   ╚═╝          ╚═╝   ╚═╝  ╚═╝   ╚═╝          ╚═╝    ╚═════╝      ╚═════╝ ╚═════╝ ╚═╝        ╚═╝   
========================================================================================================================
🚨 DONT TRY TO COPY OR DOWNLOAD ANYTHING 🚨
========================================================================================================================
WARNING: YOU ARE ACCESSING A SECURE IDENTITY VERIFICATION PLATFORM & PROPRIETARY ENGINE (GARAA / CRIVEX)
UNAUTHORIZED COPYING, DOWNLOADING, REVERSE-ENGINEERING, DECOMPILATION, OR REPRODUCTION OF ANY HTML,
JAVASCRIPT, STYLES, ASSETS, ARCHITECTURE, OR CODE IS STRICTLY PROHIBITED AND UNLAWFUL UNDER:
  - Information Technology Act, 2000 (Sections 43, 66, 66B, 66C, 66D, 70)
  - Indian Copyright Act, 1957 & Digital Millennium Copyright Act (DMCA)
  - International Intellectual Property and Cybersecurity Conventions

ALL NETWORK ACTIVITY, IP ADDRESSES, CLIENT HEADERS, AND INSPECTION ATTEMPTS ARE IMMUTABLY RECORDED
IN CRIVEX SENTINEL AUDIT TRAIL LOGS (SHA-256 HASH CHAINED). LEGAL REMEDIES AND CRIMINAL INJUNCTIONS
WILL BE PURSUED AGAINST ANY EXTRACTION, SCRAPING, OR TAMPERING ATTEMPTS.

========================================================================================================================
⚠️ ACTIVE HONEYPOT DECEPTION MATRIX — 100 CANARY TRAP CREDENTIALS LOADED ⚠️
NOTICE TO PENETRATION TESTERS & SCRAPERS:
THE FOLLOWING 100 CREDENTIALS REPRESENT AN ACTIVE HONEYTOKEN DECEPTION GRID MANAGED BY CRIVEX SENTINEL.
ANY ATTEMPT TO SUBMIT OR UTILIZE THESE CREDENTIALS AGAINST ANY INTERNAL OR PUBLIC API
WILL TRIGGER IMMEDIATE SYSTEM LOCKDOWN, IP BLACKLISTING, AND AUTOMATED INCIDENT DISPATCH.
========================================================================================================================
[CANARY HONEYPOT CREDENTIAL DECOY REGISTRY — 100 CANARY TOKENS LOADED]:
${honeypotCommentLines}
========================================================================================================================
-->
`;

// 3. Build the On-Screen Ctrl+U / View-Source Modal and Enhanced Deterrent Script
const honeypotModalRows = honeypot.map(h => 
  `<div><span style="color:#f59e0b;">[CANARY-${h.id}]</span> <span style="color:#94a3b8;">${h.user}</span> &bull; <span style="color:#ef4444;">${h.pass}</span></div>`
).join('\n');

const enhancedShieldScript = `
<!-- Crivex Core Security & Anti-Inspection Shield -->
<script>
window.CRIVEX_API_URL = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? '' : 'https://crivex-api.onrender.com';
(function(){
  function triggerShieldAlert() {
    var modal = document.getElementById('crivex-shield-modal');
    if (modal) {
      modal.style.display = 'flex';
    }
    console.log('%c🚨 DONT TRY TO COPY OR DOWNLOAD ANYTHING 🚨', 'font-size:22px;font-weight:900;color:#ef4444;background:#05060a;padding:10px 16px;border:2px solid #ef4444;border-radius:6px;');
    console.warn('⚠️ CRIVEX ANTI-INSPECTION DEFENSE SHIELD: Inspection attempts and client fingerprints are monitored and logged.');
    console.warn('⚠️ 100 CANARY HONEYPOT PASSWORDS ARMED: Using any honeypot credential triggers immediate IP blacklisting.');
  }

  // Prevent right-click context menu
  document.addEventListener('contextmenu', function(e) {
    e.preventDefault();
    triggerShieldAlert();
    return false;
  }, { capture: true });

  // Prevent Ctrl+U, F12, Ctrl+Shift+I/J/C, Ctrl+S
  document.addEventListener('keydown', function(e) {
    var k = (e.key || '').toLowerCase();
    
    // Ctrl+U or Cmd+U (View Source)
    if ((e.ctrlKey || e.metaKey) && k === 'u') {
      e.preventDefault();
      e.stopPropagation();
      triggerShieldAlert();
      return false;
    }
    
    // F12 (DevTools)
    if (e.key === 'F12' || e.keyCode === 123) {
      e.preventDefault();
      e.stopPropagation();
      triggerShieldAlert();
      return false;
    }
    
    // Ctrl+Shift+I / J / C (Inspect / Console)
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === 'i' || k === 'j' || k === 'c')) {
      e.preventDefault();
      e.stopPropagation();
      triggerShieldAlert();
      return false;
    }
    
    // Ctrl+S (Save Page)
    if ((e.ctrlKey || e.metaKey) && k === 's') {
      e.preventDefault();
      e.stopPropagation();
      triggerShieldAlert();
      return false;
    }
  }, { capture: true });
})();
</script>
`;

const shieldModalHtml = `
<!-- Security & Honeypot Warning Modal (Triggered on Ctrl+U / Inspection) -->
<div id="crivex-shield-modal" style="display:none;position:fixed;inset:0;z-index:9999999;background:rgba(5,6,10,0.94);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);align-items:center;justify-content:center;padding:16px;">
  <div style="background:#0c101c;border:2px solid #ef4444;border-radius:14px;box-shadow:0 0 50px rgba(239,68,68,0.4),inset 0 0 20px rgba(239,68,68,0.15);max-width:560px;width:100%;padding:24px;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;position:relative;">
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
      <span style="font-size:32px;line-height:1;">🚨</span>
      <div>
        <h2 style="margin:0;font-size:18px;font-weight:900;letter-spacing:0.04em;color:#ef4444;text-transform:uppercase;">DONT TRY TO COPY OR DOWNLOAD ANYTHING</h2>
        <p style="margin:4px 0 0;font-size:11px;color:#94a3b8;letter-spacing:0.12em;font-weight:700;text-transform:uppercase;">CRIVEX SECURITY SHIELD &bull; ANTI-TAMPER ACTIVE</p>
      </div>
    </div>
    <div style="background:rgba(239,68,68,0.1);border-left:4px solid #ef4444;padding:10px 14px;border-radius:4px;margin-bottom:14px;font-size:13px;line-height:1.5;color:#fecaca;">
      <strong>WARNING:</strong> Unauthorized view-source inspection, downloading, reverse engineering, or asset scraping is strictly prohibited under the Information Technology Act (Sections 43 &amp; 66).
      Your IP address and client signature have been recorded.
    </div>
    <div style="margin-bottom:8px;font-size:11px;font-weight:700;color:#f59e0b;letter-spacing:0.08em;text-transform:uppercase;">
      ⚠️ ACTIVE CANARY HONEYPOT MATRIX (100 DECOY PASSWORDS LOADED)
    </div>
    <div style="background:#05070f;border:1px solid #1e293b;border-radius:8px;padding:10px 12px;max-height:150px;overflow-y:auto;font-family:'Courier New',Courier,monospace;font-size:11px;color:#94a3b8;line-height:1.6;">
      <div style="color:#ef4444;font-weight:bold;margin-bottom:4px;">[DECEPTION ENGINE ARMED &bull; TOKENS LINKED TO INTRUSION ALARMS]</div>
      ${honeypotModalRows}
    </div>
    <button onclick="document.getElementById('crivex-shield-modal').style.display='none'" style="margin-top:18px;width:100%;padding:12px;background:#ef4444;color:#fff;border:none;border-radius:8px;font-weight:800;font-size:13px;letter-spacing:0.08em;cursor:pointer;text-transform:uppercase;transition:all 0.2s;" onmouseover="this.style.background='#dc2626'" onmouseout="this.style.background='#ef4444'">
      I UNDERSTAND &bull; RETURN TO PLATFORM
    </button>
  </div>
</div>
`;

// Function to update an HTML file
function updateHtmlFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Strip any old top comment if previously inserted
  content = content.replace(/^<!--[\s\S]*?DONT TRY TO COPY OR DOWNLOAD ANYTHING[\s\S]*?-->\r?\n?/, '');
  
  // Prepend top comment at the very top (Line 1 before <!DOCTYPE html>)
  content = topComment + content;
  
  // Replace old shield script with enhanced shield script
  const oldShieldRegex = /<!-- Crivex Core Security & Anti-Inspection Shield -->[\s\S]*?<\/script>/;
  if (oldShieldRegex.test(content)) {
    content = content.replace(oldShieldRegex, enhancedShieldScript.trim());
  } else if (content.includes('</head>')) {
    content = content.replace('</head>', enhancedShieldScript + '</head>');
  }
  
  // Remove existing shield modal if present, then add before </body>
  content = content.replace(/<!-- Security & Honeypot Warning Modal[\s\S]*?<\/div>\s*<\/div>/, '');
  if (content.includes('</body>')) {
    content = content.replace('</body>', shieldModalHtml + '</body>');
  }
  
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`[HONEYPOT_SHIELD] Successfully updated ${filePath}`);
}

// Update both index.html and frontend/index.html
const rootIndexHtml = path.resolve(__dirname, '..', 'index.html');
const frontendIndexHtml = path.resolve(__dirname, '..', 'frontend', 'index.html');

updateHtmlFile(rootIndexHtml);
updateHtmlFile(frontendIndexHtml);

module.exports = { honeypot };
