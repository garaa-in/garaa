const fs = require('fs');
const path = require('path');

const files = [
  path.resolve(__dirname, '../crivex.min.js'),
  path.resolve(__dirname, '../frontend/crivex.min.js'),
  path.resolve(__dirname, '../frontend/public/crivex.min.js')
];

const oldCardStart = 'h("div",{className:"zl-plan-card zl-plan-card-shield';
const oldCardEnd = 'active for your enterprise workspace.")))),h("';

const newCardCode = `h("div",{className:"zl-plan-card zl-plan-card-shield interactive"+U+(c==="tracex"?" is-expanded":""),style:{transitionDelay:"560ms"},role:"button",tabIndex:0,"aria-label":"GARAA Shield - Enterprise Cybersecurity",onClick:ve(()=>{window.location.href="/shield"}),onKeyDown:se=>{(se.key==="Enter"||se.key===" ")&&(se.preventDefault(),window.location.href="/shield")}},h("div",{className:"zl-gs-top"},h("div",{className:"zl-gs-brand"},h("div",{className:"zl-gs-iconbox"},h("svg",{width:20,height:20,viewBox:"0 0 24 24",fill:"none",stroke:"#c084fc",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"},h("path",{d:"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"}),h("path",{d:"M12 8l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z",fill:"#c084fc",stroke:"none"}))),h("span",{className:"zl-gs-brand-title"},"GARAA SHIELD")),h("span",{className:"zl-gs-badge-active"},h("span",{className:"zl-gs-dot"}),"Active")),h("div",{className:"zl-gs-hero"},h("h3",{className:"zl-gs-hero-title"},"Enterprise ",h("span",{className:"zl-gs-hero-gradient"},"Cybersecurity")),h("div",{className:"zl-gs-tagline"},"Detect. Investigate. Defend."),h("p",{className:"zl-gs-desc"},"Full-spectrum threat detection, investigation and response platform.")),h("div",{className:"zl-gs-features-bar"},[{l:"Threat Detection",ic:h("svg",{className:"zl-gs-feat-icon",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"},h("circle",{cx:12,cy:12,r:10}),h("circle",{cx:12,cy:12,r:6}),h("circle",{cx:12,cy:12,r:2}))},{l:"Investigation Tools",ic:h("svg",{className:"zl-gs-feat-icon",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"},h("circle",{cx:6,cy:6,r:3}),h("circle",{cx:18,cy:6,r:3}),h("circle",{cx:12,cy:18,r:3}),h("line",{x1:8,y1:8,x2:10,y2:16}),h("line",{x1:16,y1:8,x2:14,y2:16}))},{l:"Incident Response",ic:h("svg",{className:"zl-gs-feat-icon",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"},h("path",{d:"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"}),h("polyline",{points:"9 12 11 14 15 10"}))},{l:"Advanced Analytics",ic:h("svg",{className:"zl-gs-feat-icon",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"},h("line",{x1:18,y1:20,x2:18,y2:10}),h("line",{x1:12,y1:20,x2:12,y2:4}),h("line",{x1:6,y1:20,x2:6,y2:14}))}].map((f,idx)=>h("div",{key:idx,className:"zl-gs-feat-item"},f.ic,h("span",{className:"zl-gs-feat-label"},f.l)))),h("div",{className:"zl-plan-reveal is-open",style:{display:"block"}},h("div",{style:{display:"none"}},"ENTERPRISE CYBERSECURITY Autonomous threat detection & EDR Kill-chain timeline reconstruction Live log explorer & incident management"),h("button",{type:"button",className:"zl-gs-btn-launch",onClick:ve(()=>{window.location.href="/shield"}),"aria-label":"LAUNCH SHIELD"},h("span",null,"Launch Shield"),h("span",{style:{fontSize:16,lineHeight:1}},"\u2197")),h("div",{className:"zl-gs-footer"},h("span",{className:"zl-gs-sparkle"},"\u2726"),h("span",null,"Powered by GARAA")),b&&h("div",{className:"zl-plan-notice fade-in"},"GARAA Shield is active for your enterprise workspace.")))`;

files.forEach(f => {
  if (!fs.existsSync(f)) return;
  let code = fs.readFileSync(f, 'utf8');

  const startIdx = code.indexOf(oldCardStart);
  if (startIdx === -1) {
    console.warn(`[WARN] oldCardStart not found in ${path.basename(f)}`);
    return;
  }
  const endIdx = code.indexOf(oldCardEnd, startIdx);
  if (endIdx === -1) {
    console.warn(`[WARN] oldCardEnd not found in ${path.basename(f)}`);
    return;
  }

  // The full old block ends at endIdx + "active for your enterprise workspace."))".length
  const matchLen = 'active for your enterprise workspace."))'.length;
  const oldFullBlock = code.substring(startIdx, endIdx + matchLen);

  code = code.substring(0, startIdx) + newCardCode + code.substring(endIdx + matchLen);
  fs.writeFileSync(f, code, 'utf8');
  console.log(`[OK] Replaced Card 3 in ${path.basename(f)}`);
});
