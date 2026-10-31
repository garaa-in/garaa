const fs = require('fs');
const path = require('path');

const files = [
  path.resolve(__dirname, '../crivex.min.js'),
  path.resolve(__dirname, '../frontend/crivex.min.js'),
  path.resolve(__dirname, '../frontend/public/crivex.min.js')
];

files.forEach(f => {
  if (!fs.existsSync(f)) {
    console.warn('[WARN] File does not exist:', f);
    return;
  }
  let code = fs.readFileSync(f, 'utf8');
  let modified = false;

  // 1. Ensure LAUNCH SHIELD button directly navigates to /shield
  const targetClick = 'onClick:ve(()=>{if(window.__openGaraaShield){window.__openGaraaShield()}else{window.location.href="/shield"}})';
  const newClick = 'onClick:ve(()=>{window.location.href="/shield"})';
  if (code.includes(targetClick)) {
    code = code.replace(targetClick, newClick);
    console.log(`[OK] Updated LAUNCH SHIELD onClick in ${path.basename(f)}`);
    modified = true;
  } else {
    console.warn(`[WARN] targetClick not found in ${path.basename(f)}`);
  }

  // 2. Dismiss #ld inside GaraaShieldView shadow root so it NEVER gets stuck
  const targetYr = 'F&&(F.textContent=new Date().getFullYear());';
  const newDismiss = 'F&&(F.textContent=new Date().getFullYear());const ld=j("#ld");if(ld){setTimeout(()=>{ld.classList.add("off");setTimeout(()=>{try{ld.remove()}catch(e){}},400)},250)}';
  if (code.includes(targetYr) && !code.includes('ld.classList.add("off")')) {
    code = code.replace(targetYr, newDismiss);
    console.log(`[OK] Injected ld auto-dismiss into GaraaShieldView in ${path.basename(f)}`);
    modified = true;
  }

  // 3. Ensure all fetch calls in GaraaShieldView route to Render API
  // Replace fetch("/api/v1/shield with fetch((window.CRIVEX_API_URL||'https://crivex-api.onrender.com')+"/api/v1/shield
  const oldFetch = 'fetch("/api/v1/shield';
  const newFetch = 'fetch((window.CRIVEX_API_URL||\'https://crivex-api.onrender.com\')+"/api/v1/shield';
  if (code.includes(oldFetch)) {
    const parts = code.split(oldFetch);
    code = parts.join(newFetch);
    console.log(`[OK] Prepended Render API URL to ${parts.length - 1} fetch calls in ${path.basename(f)}`);
    modified = true;
  }

  if (modified) {
    fs.writeFileSync(f, code, 'utf8');
    console.log(`[SAVED] ${f}`);
  } else {
    console.log(`[NO_CHANGE] ${f}`);
  }
});
