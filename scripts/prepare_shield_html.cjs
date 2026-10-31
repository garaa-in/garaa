const fs = require('fs');
const path = require('path');

const srcPath = 'C:/Users/parth/.gemini/antigravity/brain/4c6b359d-4d77-4608-8ddb-9fc76b24e5f2/.user_uploaded/media_1793449737517_d643a17d.html';
const destDir = path.resolve(__dirname, '../frontend/public/shield');
const destPath = path.join(destDir, 'index.html');

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

let html = fs.readFileSync(srcPath, 'utf8');

// 1. Universal fetch interceptor in <head>
const fetchInterceptor = `
<script>
window.CRIVEX_API_URL = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? '' : 'https://crivex-api.onrender.com';
(function(){
  var oFetch = window.fetch;
  window.fetch = function(url, opt){
    if (typeof url === 'string' && url.indexOf('/api/v1/') === 0) {
      url = (window.CRIVEX_API_URL || 'https://crivex-api.onrender.com') + url;
    }
    return oFetch.call(this, url, opt);
  };
})();
</script>
`;

html = html.replace('</head>', `${fetchInterceptor}\n</head>`);

// 2. Navigation bar: add Return to GARAA Platform link & Command Centre link
const oldNavBtn = '<button class="btn p" data-open>Early Access</button>';
const newNavBtns = `
<a href="/" class="btn s" style="background:rgba(255,255,255,0.95);color:#0d0e12;text-decoration:none;font-weight:600;display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(13,14,18,0.15);margin-right:8px;cursor:pointer;">← GARAA Platform</a>
<a href="#/overview" class="btn p" style="text-decoration:none;">Command Centre</a>
`.trim();

if (html.includes(oldNavBtn)) {
  html = html.replace(oldNavBtn, newNavBtns);
  console.log('[OK] Replaced Early Access in navbar');
} else {
  console.warn('[WARN] Could not find navbar button');
}

// 3. Mobile menu: add Return to GARAA Platform link
const oldMenuTarget = '<div class="menu" id="menu">';
const newMenuAddition = `<div class="menu" id="menu">
<a href="/" class="btn s" style="background:#fff;color:#0d0e12;text-decoration:none;font-weight:600;display:flex;justify-content:center;margin-top:14px;border:1px solid rgba(13,14,18,0.15)">← Return to GARAA Platform</a>
<a href="#/overview" class="btn p" style="text-decoration:none;margin-top:10px;justify-content:center">Launch Command Centre</a>
`;

if (html.includes(oldMenuTarget)) {
  html = html.replace(oldMenuTarget, newMenuAddition);
  console.log('[OK] Updated mobile menu');
}

// 4. Loader dismissal fix in Script 0
const oldLoaderCode = `// loader
const ld=$('#ld'),t0=performance.now();
function go(){if(document.body.classList.contains('ready'))return;ld.classList.add('off');document.body.classList.add('ready');setTimeout(()=>ld.remove(),1700);setTimeout(()=>document.body.classList.add('intro-done'),3000)}
const fin=()=>setTimeout(go,Math.max(0,1300-(performance.now()-t0)));
if(reduce){ld.remove();document.body.classList.add('ready')}else{if(document.readyState==='complete')fin();else addEventListener('load',fin);setTimeout(go,3500)}`;

const newLoaderCode = `// loader
const ld=$('#ld'),t0=performance.now();
function go(){if(document.body.classList.contains('ready'))return;if(ld)ld.classList.add('off');document.body.classList.add('ready');setTimeout(()=>{if(ld)try{ld.remove()}catch(e){}},1000);setTimeout(()=>document.body.classList.add('intro-done'),1500)}
const fin=()=>setTimeout(go,Math.max(0,350-(performance.now()-t0)));
if(reduce){if(ld)ld.remove();document.body.classList.add('ready')}else{if(document.readyState==='complete'||document.readyState==='interactive')fin();else addEventListener('load',fin);setTimeout(go,500)}`;

if (html.includes(oldLoaderCode)) {
  html = html.replace(oldLoaderCode, newLoaderCode);
  console.log('[OK] Fast loader dismissal updated');
} else {
  console.warn('[WARN] Loader code string mismatch');
}

// 5. Command Centre sidebar: add return to GARAA Platform
const asideTarget = '<aside><div class="logo" style="margin:4px 14px 18px">${LOGO}GARAA SHIELD</div>';
const asideReplacement = '<aside><div class="logo" style="margin:4px 14px 18px">${LOGO}GARAA SHIELD</div><a href="/" style="display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:14px;text-decoration:none;color:var(--m);margin-bottom:12px;font-weight:600;background:rgba(255,255,255,0.7);border:1px solid var(--l);"><svg viewBox="0 0 24 24" width="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>GARAA Platform</a>';

if (html.includes(asideTarget)) {
  html = html.replace(asideTarget, asideReplacement);
  console.log('[OK] Added GARAA Platform link in Command Centre sidebar');
}

// 6. In Script 1: sync live backend data with real endpoints
const syncScript = `
async function syncBackendData(){
  try {
    const ovRes = await fetch('/api/v1/shield/overview');
    if (ovRes.ok) {
      const ov = await ovRes.json();
      if (ov.success && ov.data) {
        window.__shieldOverview = ov.data;
        if (ov.data.recentEvents && ov.data.recentEvents.length) {
          const mapped = ov.data.recentEvents.map(e => ({
            id: e.id,
            ts: new Date(e.timestamp).getTime(),
            type: e.type,
            sev: e.severity,
            src: e.source,
            ip: e.ip,
            host: e.host,
            user: e.user || '-'
          }));
          mapped.forEach(m => {
            if (!EV.some(x => x.id === m.id)) EV.unshift(m);
          });
        }
      }
    }
  } catch(e) { console.warn('Shield overview sync error:', e); }

  try {
    const incRes = await fetch('/api/v1/shield/incidents');
    if (incRes.ok) {
      const inc = await incRes.json();
      if (inc.success && inc.data && inc.data.length) {
        S.inc = inc.data.map(i => ({
          id: i.id,
          title: i.title,
          sev: i.sev || i.severity,
          status: i.status,
          owner: i.owner,
          desc: i.desc || i.description || ''
        }));
        sv('gs_inc', S.inc);
      }
    }
  } catch(e) { console.warn('Shield incidents sync error:', e); }

  try {
    const invRes = await fetch('/api/v1/shield/investigations');
    if (invRes.ok) {
      const inv = await invRes.json();
      if (inv.success && inv.data && inv.data.length) {
        S.inv = inv.data.map(iv => ({
          id: iv.id,
          title: iv.title,
          status: iv.status,
          ev: iv.ev || [],
          notes: iv.notes || [],
          ip: iv.ip || iv.relatedIp || ''
        }));
        sv('gs_inv', S.inv);
      }
    }
  } catch(e) { console.warn('Shield investigations sync error:', e); }

  try {
    const intRes = await fetch('/api/v1/shield/integrations');
    if (intRes.ok) {
      const ints = await intRes.json();
      if (ints.success && ints.data) {
        ints.data.forEach(it => {
          if (it.status === 'CONNECTED') {
            S.conn[it.name] = true;
          }
        });
        sv('gs_conn', S.conn);
      }
    }
  } catch(e) { console.warn('Shield integrations sync error:', e); }

  if (cur) {
    try {
      $('#pg').innerHTML = PAGES[cur]();
      bind(cur);
    } catch(e){}
  }
}
addEventListener('load', () => setTimeout(syncBackendData, 100));
`;

// Inject before end of Script 1
html = html.replace("addEventListener('hashchange',mode);mode();})();</script>", `${syncScript}\naddEventListener('hashchange',mode);mode();})();</script>`);

fs.writeFileSync(destPath, html, 'utf8');
console.log(`[DONE] Wrote ${html.length} bytes to ${destPath}`);
