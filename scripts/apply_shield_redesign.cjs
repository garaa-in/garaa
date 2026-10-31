const fs = require('fs');
const path = require('path');

// 1. UPDATE frontend/public/shield/index.html FOR HORIZONTAL OVERVIEW
const shieldHtmlPath = path.resolve(__dirname, '../frontend/public/shield/index.html');
let shieldHtml = fs.readFileSync(shieldHtmlPath, 'utf8');

// Insert the horizontal overview CSS into <template id="gst"><style>
const horizontalOverviewCss = `
/* ===== HORIZONTAL OVERVIEW ARCHITECTURE ===== */
.ov-stats-row {
  display: grid !important;
  grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
  gap: 16px !important;
  width: 100% !important;
  margin-bottom: 18px !important;
}
.ov-kpi-card {
  min-width: 0 !important;
  padding: 18px 20px !important;
}
.ov-kpi-card .sp2 {
  display: flex !important;
  align-items: flex-end !important;
  justify-content: space-between !important;
  gap: 8px !important;
  min-width: 0 !important;
}
.ov-kpi-card .sp2 svg {
  max-width: 90px !important;
  height: auto !important;
  flex-shrink: 0 !important;
}
.ov-mid-row {
  display: grid !important;
  grid-template-columns: minmax(0, 6fr) minmax(0, 3fr) minmax(0, 3fr) !important;
  gap: 16px !important;
  width: 100% !important;
  margin-bottom: 18px !important;
  align-items: stretch !important;
}
.ov-mid-row > .card {
  min-width: 0 !important;
  display: flex !important;
  flex-direction: column !important;
}
.ov-bot-row {
  display: grid !important;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr) !important;
  gap: 16px !important;
  width: 100% !important;
  align-items: stretch !important;
}
.ov-bot-row > .card {
  min-width: 0 !important;
}
.ov-score-row {
  display: flex !important;
  flex-direction: row !important;
  align-items: center !important;
  justify-content: space-around !important;
  gap: 24px !important;
  flex-wrap: nowrap !important;
  width: 100% !important;
  padding: 12px 0 !important;
}
.ov-score-gauge {
  flex: 0 0 auto !important;
  text-align: center !important;
}
.ov-score-checklist {
  flex: 1 1 auto !important;
  min-width: 0 !important;
}
@media (max-width: 1024px) {
  .ov-stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
  .ov-mid-row { grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) !important; }
  .ov-alerts-card { grid-column: span 2 !important; }
}
@media (max-width: 768px) {
  .ov-stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
  .ov-mid-row { grid-template-columns: minmax(0, 1fr) !important; }
  .ov-bot-row { grid-template-columns: minmax(0, 1fr) !important; }
  .ov-alerts-card { grid-column: span 1 !important; }
  .ov-score-row { flex-wrap: wrap !important; }
}
`;

if (!shieldHtml.includes('/* ===== HORIZONTAL OVERVIEW ARCHITECTURE ===== */')) {
  shieldHtml = shieldHtml.replace('</style>', `${horizontalOverviewCss}\n</style>`);
  console.log('[OK] Injected horizontal overview CSS into shield/index.html');
}

// Replace PAGES.overview() body with the horizontal layout
const oldOverviewTarget = `return \`<div class="grid">\${card('Security posture',ps+'%',dl(-tr(thr)),tot.map(v=>1+Math.max(...tot)-v))}\${card('Threats detected',T,dl(tr(thr)),thr)}\${card('Events analysed',ev.length,dl(tr(tot)),tot)}\${card('System health','99.8%','<span class="chip ok">Healthy</span>',tot.map(()=>5))}
 <div class="card c6"><div class="row"><h2 class="f" style="margin:0">Threat activity</h2><div class="tabs">\${['1h','24h','7d','30d'].map((l,i)=>\`<button data-rg="\${i}" class="\${S.range===i?'on':''} ">\${l}</button>\`).join('')}</div></div>\${area(tot)}<div class="row sm m" style="justify-content:space-between;margin-left:30px">\${lbl.map(x=>\`<span>\${x}</span>\`).join('')}</div></div>
 <div class="card c3"><h2>Threat types</h2><svg viewBox="0 0 120 120" width="120">\${dn}</svg>\${K.map((k,i)=>\`<div class="lg"><i style="background:\${C[i]}"></i>\${k} <span class="m">\${Math.round(cat[k]/N*100)}%</span></div>\`).join('')}</div>
 <div class="card c3"><div class="row"><h2 class="f" style="margin:0">Critical alerts</h2><a href="#/incidents" class="sm">View all</a></div>\${ev.filter(e=>e.sev==='Critical'||e.sev==='High').slice(0,3).map(e=>\`<div style="margin:14px 0"><div class="row"><i class="dot" style="background:\${dot(e)};box-shadow:none;margin:0"></i><b class="f">\${esc(e.type)}</b><span class="sm m">\${rel(e.ts)}</span></div><div class="sm m" style="margin-left:14px">\${esc(e.ip)} → \${esc(e.host)}</div></div>\`).join('')||'<div class="empty">No critical alerts in this range.</div>'}</div>
 <div class="card c7"><div class="row"><h2 class="f" style="margin:0">Recent security events</h2><a href="#/threats" class="sm">View all</a></div><table>\${ev.slice(0,5).map(e=>\`<tr data-id="\${e.id}"><td>\${esc(e.type)}<div class="sm m">\${esc(e.host)} · \${esc(e.ip)}</div></td><td>\${chip(e.sev)}</td><td class="m sm">\${rel(e.ts)}</td></tr>\`).join('')}</table>\${ev.length?'':'<div class="empty">No events in this range.</div>'}</div>
 <div class="card c5"><h2>Security overview</h2><div class="row"><div style="text-align:center"><svg viewBox="0 0 120 70" width="150"><path d="M10 62A50 50 0 0 1 110 62" fill="none" stroke="rgba(13,14,18,.1)" stroke-width="9" stroke-linecap="round"/><path d="M10 62A50 50 0 0 1 110 62" fill="none" stroke="#14161b" stroke-width="9" stroke-linecap="round" stroke-dasharray="\${ps*1.57} 157"/></svg><div class="big" style="margin-top:-30px">\${ps}%</div><div class="sm m">Overall security score</div><span class="chip ok">Healthy</span></div><div class="f">\${['Threat detection','Response systems','Data protection','Network security'].map(x=>\`<p class="sm" style="margin:8px 0"><span style="color:var(--g)">✓</span> \${x}</p>\`).join('')}</div></div></div></div>\``;

const newOverviewReplacement = `return \`
<div class="ov-stats-row">
  \${card('Security posture',ps+'%',dl(-tr(thr)),tot.map(v=>1+Math.max(...tot)-v))}
  \${card('Threats detected',T,dl(tr(thr)),thr)}
  \${card('Events analysed',ev.length,dl(tr(tot)),tot)}
  \${card('System health','99.8%','<span class="chip ok">Healthy</span>',tot.map(()=>5))}
</div>
<div class="ov-mid-row">
  <div class="card ov-act-card">
    <div class="row"><h2 class="f" style="margin:0">Threat activity</h2><div class="tabs">\${['1h','24h','7d','30d'].map((l,i)=>\`<button data-rg="\${i}" class="\${S.range===i?'on':''} ">\${l}</button>\`).join('')}</div></div>
    \${area(tot)}
    <div class="row sm m" style="justify-content:space-between;margin-left:30px">\${lbl.map(x=>\`<span>\${x}</span>\`).join('')}</div>
  </div>
  <div class="card ov-types-card">
    <h2>Threat types</h2>
    <div style="display:flex;align-items:center;justify-content:center;margin:8px 0"><svg viewBox="0 0 120 120" width="105">\${dn}</svg></div>
    \${K.map((k,i)=>\`<div class="lg"><i style="background:\${C[i]}"></i>\${k} <span class="m">\${Math.round(cat[k]/N*100)}%</span></div>\`).join('')}
  </div>
  <div class="card ov-alerts-card">
    <div class="row"><h2 class="f" style="margin:0">Critical alerts</h2><a href="#/incidents" class="sm">View all</a></div>
    \${ev.filter(e=>e.sev==='Critical'||e.sev==='High').slice(0,3).map(e=>\`<div style="margin:12px 0"><div class="row"><i class="dot" style="background:\${dot(e)};box-shadow:none;margin:0"></i><b class="f" style="font-size:13px">\${esc(e.type)}</b><span class="sm m">\${rel(e.ts)}</span></div><div class="sm m" style="margin-left:14px;font-size:12px">\${esc(e.ip)} → \${esc(e.host)}</div></div>\`).join('')||'<div class="empty">No critical alerts in this range.</div>'}
  </div>
</div>
<div class="ov-bot-row">
  <div class="card ov-events-card">
    <div class="row"><h2 class="f" style="margin:0">Recent security events</h2><a href="#/threats" class="sm">View all</a></div>
    <table>\${ev.slice(0,5).map(e=>\`<tr data-id="\${e.id}"><td>\${esc(e.type)}<div class="sm m">\${esc(e.host)} · \${esc(e.ip)}</div></td><td>\${chip(e.sev)}</td><td class="m sm">\${rel(e.ts)}</td></tr>\`).join('')}</table>
    \${ev.length?'':'<div class="empty">No events in this range.</div>'}
  </div>
  <div class="card ov-sec-card">
    <h2>Security overview</h2>
    <div class="ov-score-row">
      <div class="ov-score-gauge">
        <svg viewBox="0 0 120 70" width="135"><path d="M10 62A50 50 0 0 1 110 62" fill="none" stroke="rgba(13,14,18,.1)" stroke-width="9" stroke-linecap="round"/><path d="M10 62A50 50 0 0 1 110 62" fill="none" stroke="#14161b" stroke-width="9" stroke-linecap="round" stroke-dasharray="\${ps*1.57} 157"/></svg>
        <div class="big" style="margin-top:-28px">\${ps}%</div>
        <div class="sm m">Overall security score</div>
        <span class="chip ok" style="margin-top:4px">Healthy</span>
      </div>
      <div class="ov-score-checklist">
        \${['Threat detection','Response systems','Data protection','Network security'].map(x=>\`<p class="sm" style="margin:8px 0;display:flex;align-items:center;gap:6px"><span style="color:var(--g);font-weight:700">✓</span> <span>\${x}</span></p>\`).join('')}
      </div>
    </div>
  </div>
</div>\``;

// Let's do a more robust find-and-replace for the overview return block
const ovStartIdx = shieldHtml.indexOf('overview(){');
const ovReturnIdx = shieldHtml.indexOf('return `<div class="grid">', ovStartIdx);
const ovEndIdx = shieldHtml.indexOf('threats(){', ovReturnIdx);

if (ovReturnIdx !== -1 && ovEndIdx !== -1) {
  // Find the exact closing template literal before threats()
  const returnBlock = shieldHtml.substring(ovReturnIdx, ovEndIdx);
  const lastBacktick = returnBlock.lastIndexOf('`');
  if (lastBacktick !== -1) {
    const fullOldReturn = returnBlock.substring(0, lastBacktick + 1);
    shieldHtml = shieldHtml.replace(fullOldReturn, newOverviewReplacement);
    console.log('[OK] Replaced overview() return with horizontal layout in shield/index.html');
  }
} else {
  console.warn('[WARN] Could not find overview return block');
}

fs.writeFileSync(shieldHtmlPath, shieldHtml, 'utf8');
console.log('[SAVED] frontend/public/shield/index.html');
