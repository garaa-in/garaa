const fs = require('fs');
const vm = require('vm');
const path = require('path');
const esbuild = require('../frontend/node_modules/esbuild');

console.log('[1/5] Loading files and preparing minified GaraaShieldView...');
const garaaShieldViewRaw = fs.readFileSync('scripts/garaa_shield_view_bundle.js', 'utf8');
const minifiedGaraaShieldView = esbuild.transformSync(garaaShieldViewRaw, {
  minify: true,
  target: 'es2020'
}).code;

console.log('Minified GaraaShieldView length:', minifiedGaraaShieldView.length);

let code = fs.readFileSync('crivex.min.js', 'utf8');

// Fix legacy comma before try statement
if (code.includes('v&&(m={},$(v))},try{')) {
  code = code.replace('v&&(m={},$(v))},try{', 'v&&(m={},$(v))};try{');
  console.log('Fixed statement separator before try block.');
}

// Step 1: Replace TraceX plan card using safe string replacements
console.log('[2/5] Replacing TraceX plan card with GARAA Shield card...');
const target = 'h("div",{className:"zl-plan-card zl-plan-card-tracex';
const endTarget = 'h("div",{className:"zl-plan-footnote"';

const startIdx = code.indexOf(target);
const endIdx = code.indexOf(endTarget, startIdx);
if (startIdx === -1 || endIdx === -1) throw new Error('Could not find TraceX card boundaries');

const origSlice = code.slice(startIdx, endIdx);
let newSlice = origSlice;
newSlice = newSlice.replace('zl-plan-card-tracex', 'zl-plan-card-shield zl-plan-card-tracex');
newSlice = newSlice.replace('aria-label:"TraceX - Coming Soon - Next-generation risk intelligence"', 'aria-label:"GARAA Shield - Enterprise AI Cybersecurity Platform"');
newSlice = newSlice.replace('h("polygon",{points:"12 2 22 12 12 22 2 12"}),h("circle",{cx:12,cy:12,r:3.5,stroke:"#a855f7"}),h("circle",{cx:12,cy:12,r:1.5,fill:"#c084fc",stroke:"none"})', 'h("path",{d:"M16 2 3 7v10c0 9 6 15 13 17 7-2 13-8 13-17V7z"}),h("path",{d:"M16 12v12M10 15l6 4 6-4",strokeWidth:1.5})');
newSlice = newSlice.replace('stroke:"#7c3aed"', 'stroke:"#00e5ff"');
newSlice = newSlice.replace('viewBox:"0 0 24 24"', 'viewBox:"0 0 32 36"');
newSlice = newSlice.replace('className:"zl-plan-badge zl-plan-badge-soon"},"COMING SOON"', 'className:"zl-plan-badge zl-plan-badge-soon",style:{background:"rgba(0,229,255,0.12)",color:"#00e5ff",borderColor:"rgba(0,229,255,0.3)"}},"ACTIVE DEFENSE"');
newSlice = newSlice.replace('"TRACEX"', '"GARAA SHIELD"');
newSlice = newSlice.replace('className:"zl-plan-soon-text"},"COMING SOON"', 'className:"zl-plan-soon-text",style:{color:"#00e5ff",fontWeight:700}},"ENTERPRISE CYBERSECURITY"');
newSlice = newSlice.replace('An upcoming digital risk intelligence product designed to investigate suspicious activity and uncover potential security signals.', 'Autonomous AI cybersecurity platform with real-time threat detection, event correlation, attack timeline reconstruction, and unified incident management.');
newSlice = newSlice.replace('["Suspicious-activity investigation","Digital risk intelligence","Potential threat indicators"]', '["Autonomous threat detection & EDR","Kill-chain timeline reconstruction","Live log explorer & incident management"]');
newSlice = newSlice.replace('Joining the Crivex family soon at an affordable price.', 'Full-stack defense platform integrated with GARAA Sentinel.');
newSlice = newSlice.replace('"Stay tuned for TraceX launch"', '"Launch GARAA Shield"');
newSlice = newSlice.replace('"STAY TUNED"', '"LAUNCH SHIELD"');
newSlice = newSlice.replace('onClick:ve(X)', 'onClick:ve(()=>{if(window.__openGaraaShield){window.__openGaraaShield()}else{window.location.href="/shield"}})');
newSlice = newSlice.replace('style:{color:"#7c3aed"}', 'style:{color:"#00e5ff"}');
newSlice = newSlice.replace('TraceX will be available soon. No action required today.', 'GARAA Shield is active for your enterprise workspace.');

code = code.replace(origSlice, newSlice);
console.log('TraceX card successfully replaced with GARAA Shield card.');

// Step 2: Inject GaraaShieldView definition before function App()
console.log('[3/5] Injecting GaraaShieldView before function App()...');
code = code.replace('function App()', minifiedGaraaShieldView + '\nfunction App()');

// Step 3: Inject Shield state & router in App()
console.log('[4/5] Injecting Shield state and rendering branch in App()...');
const appHooksCode = 'const[isShieldActive,setIsShieldActive]=useState(()=>{const p=window.location.pathname,hsh=window.location.hash;return p.startsWith("/shield")||hsh.startsWith("#/shield")||(hsh.startsWith("#/")&&["#/overview","#/threats","#/reconstruction","#/logs","#/investigations","#/incidents","#/intel","#/integrations","#/reports","#/settings","#/onboard","#/login","#/signup","#/reset","#/forgot"].some(r=>hsh.startsWith(r)))});useEffect(()=>{const onUrl=()=>{const p=window.location.pathname,hsh=window.location.hash;setIsShieldActive(p.startsWith("/shield")||hsh.startsWith("#/shield")||(hsh.startsWith("#/")&&["#/overview","#/threats","#/reconstruction","#/logs","#/investigations","#/incidents","#/intel","#/integrations","#/reports","#/settings","#/onboard","#/login","#/signup","#/reset","#/forgot"].some(r=>hsh.startsWith(r))))};window.addEventListener("popstate",onUrl),window.addEventListener("hashchange",onUrl);return()=>{window.removeEventListener("popstate",onUrl),window.removeEventListener("hashchange",onUrl)}},[]);window.__openGaraaShield=()=>{window.history.pushState(null,"","/shield"),setIsShieldActive(!0),window.dispatchEvent(new PopStateEvent("popstate"))};';

code = code.replace('function App(){const[i,s]=useState(!1),', 'function App(){' + appHooksCode + 'const[i,s]=useState(!1),');

const landingTrigger = ',!i)return h(Landing,{';
const newLandingTrigger = ',isShieldActive)return h(GaraaShieldView,{onBackToGaraa:()=>{window.history.pushState(null,"","/"),window.location.hash="",setIsShieldActive(!1),window.dispatchEvent(new PopStateEvent("popstate"))}});if(!i)return h(Landing,{';

code = code.replace(landingTrigger, newLandingTrigger);

console.log('[5/5] Validating entire patched bundle with Node VM...');
try {
  new vm.Script(code);
  console.log('🎉 WHOLE BUNDLE SYNTAX VALIDATED PERFECTLY WITH 0 ERRORS!');
} catch (e) {
  console.error('Validation error:', e);
  process.exit(1);
}

// Write to all target bundles
const bundlePaths = [
  path.resolve(__dirname, '..', 'crivex.min.js'),
  path.resolve(__dirname, '..', 'frontend', 'crivex.min.js'),
  path.resolve(__dirname, '..', 'frontend', 'public', 'crivex.min.js'),
  path.resolve(__dirname, '..', 'frontend', 'dist', 'crivex.min.js')
];

bundlePaths.forEach(p => {
  fs.writeFileSync(p, code, 'utf8');
  console.log(`Updated ${path.basename(p)} (${p}) - ${code.length} bytes.`);
});

console.log('All client bundles successfully compiled, integrated, and hardened!');
