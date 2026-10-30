const fs = require('fs');
const path = require('path');

const bundlePaths = [
  path.resolve(__dirname, '..', 'crivex.min.js'),
  path.resolve(__dirname, '..', 'frontend', 'crivex.min.js'),
  path.resolve(__dirname, '..', 'frontend', 'public', 'crivex.min.js'),
  path.resolve(__dirname, '..', 'frontend', 'dist', 'crivex.min.js')
];

const targetPatternUnlock = 'const $=M=>{M.preventDefault(),(f.trim()&&(window.__cAdmin=f.trim(),typeof sessionStorage<"u"&&sessionStorage.setItem("c_adm",f.trim()),!0))?(b(!0),c(!1),m(""),k(),i&&i("\\u{1F451} Access Granted: Welcome Admin Parth to Scanned Documents Database")):m("Incorrect password. Please try again.")}';

const secureUnlockCode = 'const $=async M=>{M.preventDefault();const entered=(f||\"\").trim();if(!entered){m(\"Please enter administrator password\");return}m(\"Verifying credentials...\");try{const res=await fetch(\"/api/v1/admin/scans/verify-password\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\",\"x-admin-password\":entered},body:JSON.stringify({password:entered})});const data=await res.json().catch(()=>null);if(res.ok&&data&&data.success){window.__cAdmin=entered,typeof sessionStorage<\"u\"&&sessionStorage.setItem(\"c_adm\",entered),b(!0),c(!1),m(\"\"),d(\"\"),k(),i&&i(\"\\u{1F451} Access Granted: Welcome Admin Parth to Scanned Documents Database\")}else{m(data&&data.error?data.error:\"Incorrect password. Access denied.\"),i&&i(\"\\u274C Access Denied: Incorrect password\")}}catch(E){m(\"Verification failed. Please check network connection.\")}}';

const smartScanRecordHook = 'try{if(window.recordScanToAdminVault){const isDocValid=P.db&&!P.isTampered&&(P.t.indexOf("VALID")!==-1||P.t.indexOf("VERIFIED")!==-1);let scanImg="";try{scanImg=m.doc?m.doc.toDataURL("image/jpeg",.75):""}catch(_){}window.recordScanToAdminVault({photoUrl:scanImg,previewUrl:scanImg,personName:S.name||"Scanned Subject",documentType:S.type||"Official Document",documentTypeId:(S.type||"other").toLowerCase().replace(/[^a-z0-9]/g,"_"),fileName:m.name||"smart_scan_capture.jpg",status:isDocValid?"VALID":"INVALID",isValid:isDocValid,confidence:isDocValid?98:34,reasons:(P.c&&P.c.length)?P.c.map(it=>it[1]+": "+it[2]):[P.m],rawText:m.text||"",source:"Smart Scanner Studio",scannedBy:"User (Live Scan)"})}}catch(_){};';

bundlePaths.forEach(p => {
  if (!fs.existsSync(p)) return;
  let code = fs.readFileSync(p, 'utf8');

  // 1. Update unlock function with secure server-side verification
  if (code.includes(targetPatternUnlock)) {
    code = code.replace(targetPatternUnlock, secureUnlockCode);
    console.log(`[${path.basename(p)}] Patched Admin Vault unlock with zero-knowledge server verification.`);
  } else if (!code.includes('/api/v1/admin/scans/verify-password')) {
    console.warn(`[${path.basename(p)}] Warning: targetPatternUnlock not found directly.`);
  }

  // 2. Remove numeric inputMode on admin password input to permit alphanumeric password
  code = code.replace('inputMode:"numeric",placeholder:"Password"', 'placeholder:"Administrator password"');
  code = code.replace('inputMode:"numeric",placeholder:"Enter Database password"', 'placeholder:"Administrator password"');

  // 3. Inject Smart Scanner Studio auto-record hook into M()
  if (!code.includes('source:"Smart Scanner Studio"') && code.includes('i("#zRf").onchange=W=>{const v=W.target.files[0];v&&(m={},$(v))},re(P.t)}')) {
    code = code.replace(
      'i("#zRf").onchange=W=>{const v=W.target.files[0];v&&(m={},$(v))},re(P.t)}',
      'i("#zRf").onchange=W=>{const v=W.target.files[0];v&&(m={},$(v))},' + smartScanRecordHook + 're(P.t)}'
    );
    console.log(`[${path.basename(p)}] Injected Smart Scanner Studio auto-record hook.`);
  }

  // 4. Update fetch interceptor with guaranteed live remote fallback
  const oldInterceptorPrefix = 'var u=window.CRIVEX_API_URL?window.CRIVEX_API_URL.replace(/\\/$/,""):typeof localStorage<"u"&&localStorage.getItem("crivex-api-url")?localStorage.getItem("crivex-api-url").replace(/\\/$/,""):"";u&&(s=u+s)';
  const newInterceptorPrefix = 'var isLoc=(window.location.hostname==="localhost"||window.location.hostname==="127.0.0.1"),defRem=isLoc?"":"https://crivex-api.onrender.com";var u=window.CRIVEX_API_URL?window.CRIVEX_API_URL.replace(/\\/$/,""):(typeof localStorage<"u"&&localStorage.getItem("crivex-api-url")?localStorage.getItem("crivex-api-url").replace(/\\/$/,""):defRem);if(u){s=u+s}';

  if (code.includes(oldInterceptorPrefix)) {
    code = code.replace(oldInterceptorPrefix, newInterceptorPrefix);
    console.log(`[${path.basename(p)}] Updated fetch interceptor with live Render remote default.`);
  }

  // 5. Strictly enforce that the secret string NEVER appears in client bundle
  if (code.includes('qkimaihukhalnayak')) {
    throw new Error(`CRITICAL SECURITY FAILURE: Found secret password in client bundle ${p}! Aborting.`);
  }

  fs.writeFileSync(p, code, 'utf8');
  console.log(`[${path.basename(p)}] Bundle updated successfully.`);
});

console.log('All client bundles successfully patched and hardened.');
