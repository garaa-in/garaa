const fs = require('fs');
const path = require('path');

const files = [
  path.resolve(__dirname, '../crivex.min.js'),
  path.resolve(__dirname, '../frontend/crivex.min.js'),
  path.resolve(__dirname, '../frontend/public/crivex.min.js')
];

const horizontalCss = `
.ov-stats-row{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:16px!important;width:100%!important;margin-bottom:18px!important}
.ov-stats-row .card{min-width:0!important;padding:18px 20px!important}
.ov-mid-row{display:grid!important;grid-template-columns:minmax(0,6fr) minmax(0,3fr) minmax(0,3fr)!important;gap:16px!important;width:100%!important;margin-bottom:18px!important}
.ov-mid-row>.card{min-width:0!important;display:flex!important;flex-direction:column!important}
.ov-bot-row{display:grid!important;grid-template-columns:minmax(0,7fr) minmax(0,5fr)!important;gap:16px!important;width:100%!important}
.ov-bot-row>.card{min-width:0!important}
.ov-score-row{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-around!important;gap:24px!important;flex-wrap:nowrap!important;width:100%!important}
.ov-score-gauge{flex:0 0 auto!important;text-align:center!important}
.ov-score-checklist{flex:1 1 auto!important;min-width:0!important}
@media(max-width:1024px){.ov-stats-row{grid-template-columns:repeat(2,minmax(0,1fr))!important}.ov-mid-row{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)!important}}
@media(max-width:768px){.ov-stats-row{grid-template-columns:repeat(2,minmax(0,1fr))!important}.ov-mid-row{grid-template-columns:1fr!important}.ov-bot-row{grid-template-columns:1fr!important}.ov-score-row{flex-wrap:wrap!important}}
`;

files.forEach(f => {
  if (!fs.existsSync(f)) return;
  let code = fs.readFileSync(f, 'utf8');

  // 1. Inject horizontal CSS into template styles inside crivex.min.js
  const tplStyleTarget = '.c12{grid-column:span 12}';
  if (code.includes(tplStyleTarget) && !code.includes('.ov-stats-row')) {
    code = code.replace(tplStyleTarget, tplStyleTarget + horizontalCss);
    console.log(`[OK] Injected horizontal overview CSS in ${path.basename(f)}`);
  }

  // 2. Update overview() in GaraaShieldView to use the horizontal structure
  const oldSpaOvReturn = 'return\'<div class="grid">\'+s("Security posture"';
  if (code.includes(oldSpaOvReturn)) {
    // Find the end of this overview function
    const ovReturnIdx = code.indexOf(oldSpaOvReturn);
    const ovReturnEnd = code.indexOf('+"</div></div></div></div>"},threats(){', ovReturnIdx);
    if (ovReturnEnd !== -1) {
      const oldReturnStr = code.substring(ovReturnIdx, ovReturnEnd + '+"</div></div></div></div>"}'.length);

      const newSpaOvReturn = `return'<div class="ov-stats-row">'+s("Security posture",e+"%",'<span class="chip ok">Live Score</span>',i)+s("Threats detected",n,'<span class="chip">Active</span>',i)+s("Events analysed",t.totalEvents,'<span class="chip ok">Ingested</span>',i)+s("System health",t.systemHealth||"Optimal",'<span class="chip ok">Protected</span>',[5,5,5,5])+'</div><div class="ov-mid-row"><div class="card ov-act-card"><div class="row"><h2 class="f" style="margin:0">Threat activity</h2><div class="tabs">'+["1h","24h","7d","30d"].map((p,k)=>'<button data-rg="'+k+'" class="'+(a.range===k?"on":"")+'">'+p+"</button>").join("")+"</div></div>"+ct(i)+'<div class="row sm m" style="justify-content:space-between;margin-left:30px">'+t.timeLabels.map(p=>"<span>"+p+"</span>").join("")+'</div></div><div class="card ov-types-card"><h2>Threat types</h2><div style="display:flex;align-items:center;justify-content:center;margin:8px 0"><svg viewBox="0 0 120 120" width="105">'+x+"</svg></div>"+y.map((p,k)=>'<div class="lg"><i style="background:'+d[k]+'"></i>'+p+' <span class="m">'+r[p]+"%</span></div>").join("")+'</div><div class="card ov-alerts-card"><div class="row"><h2 class="f" style="margin:0">Critical alerts</h2><a href="#/incidents" class="sm">View all</a></div>'+(t.criticalAlerts.length?t.criticalAlerts.slice(0,3).map(p=>'<div style="margin:12px 0"><div class="row"><i class="dot" style="background:#d94c4c;box-shadow:none;margin:0"></i><b class="f" style="font-size:13px">'+o(p.type)+'</b><span class="sm m">'+O(p.timestamp)+'</span></div><div class="sm m" style="margin-left:14px;font-size:12px">'+o(p.ip)+" \u2192 "+o(p.host)+"</div></div>").join(""):'<div class="empty">No critical alerts in this range.</div>')+'</div></div><div class="ov-bot-row"><div class="card ov-events-card"><div class="row"><h2 class="f" style="margin:0">Recent security events</h2><a href="#/threats" class="sm">View all</a></div><table>'+t.recentEvents.slice(0,5).map(p=>'<tr data-id="'+p.id+'"><td>'+o(p.type)+'<div class="sm m">'+o(p.host)+" \xB7 "+o(p.ip)+"</div></td><td>"+b(p.severity)+'</td><td class="m sm">'+O(p.timestamp)+"</td></tr>").join("")+"</table>"+(t.recentEvents.length?"":'<div class="empty">No events in this range.</div>')+'</div><div class="card ov-sec-card"><h2>Security overview</h2><div class="ov-score-row"><div class="ov-score-gauge"><svg viewBox="0 0 120 70" width="135"><path d="M10 62A50 50 0 0 1 110 62" fill="none" stroke="rgba(13,14,18,.1)" stroke-width="9" stroke-linecap="round"/><path d="M10 62A50 50 0 0 1 110 62" fill="none" stroke="#14161b" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+e*1.57+' 157"/></svg><div class="big" style="margin-top:-28px">'+e+'%</div><div class="sm m">Overall security score</div><span class="chip ok">Protected</span></div><div class="ov-score-checklist">'+["Autonomous EDR","Kill-chain correlation","Cryptographic log registry","Real-time incident response"].map(p=>'<p class="sm" style="margin:8px 0;display:flex;align-items:center;gap:6px"><span style="color:var(--g);font-weight:700">\u2713</span> <span>'+p+"</span></p>").join("")+"</div></div></div></div>"}`;

      code = code.replace(oldReturnStr, newSpaOvReturn);
      console.log(`[OK] Updated SPA overview return in ${path.basename(f)}`);
    }
  }

  fs.writeFileSync(f, code, 'utf8');
});
