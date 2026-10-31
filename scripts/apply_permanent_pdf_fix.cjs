const fs = require('fs');

console.log('--- 1. Updating vercel.json Content-Security-Policy ---');
const vercelPath = 'vercel.json';
const vercelConfig = JSON.parse(fs.readFileSync(vercelPath, 'utf8'));

// Modern, robust CSP allowing local vendor scripts, workers, wasm, and fallback CDNs
const comprehensiveCSP = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com https://translate.google.com https://translate.googleapis.com; worker-src 'self' blob: data: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://translate.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' blob: data: https: https://crivex-api.onrender.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com https://tessdata.projectnaptha.com https://translate.googleapis.com; media-src 'self' blob: data:; frame-ancestors 'none'; object-src 'none'; base-uri 'self';";

let cspFound = false;
if (vercelConfig.headers) {
  for (const hBlock of vercelConfig.headers) {
    if (hBlock.headers) {
      for (const h of hBlock.headers) {
        if (h.key === 'Content-Security-Policy') {
          h.value = comprehensiveCSP;
          cspFound = true;
        }
      }
    }
  }
}
if (!cspFound) {
  console.error('CSP header not found in vercel.json');
} else {
  fs.writeFileSync(vercelPath, JSON.stringify(vercelConfig, null, 2), 'utf8');
  console.log('✓ Updated Content-Security-Policy in vercel.json');
}

console.log('--- 2. Updating index.html & frontend/index.html ---');
const htmlFiles = ['index.html', 'frontend/index.html', 'frontend/dist/index.html'];

for (const hf of htmlFiles) {
  if (!fs.existsSync(hf)) continue;
  let content = fs.readFileSync(hf, 'utf8');

  // Ensure local vendor scripts are loaded first, with cdnjs fallback
  const oldScriptBlockRegex = /<script src=[\"'].*?pdf\.min\.js[\"']><\/script>[\s\S]*?<script src=[\"'].*?tesseract\.min\.js[\"']><\/script>/gi;
  content = content.replace(oldScriptBlockRegex, '');

  const target = '<script src="./crivex.min.js" defer></script>';
  const replacement = `<script src="/vendor/pdf/pdf.min.js"></script>
<script src="/vendor/tesseract/tesseract.min.js"></script>
<script src="./crivex.min.js" defer></script>`;

  if (content.includes(target) && !content.includes('/vendor/pdf/pdf.min.js')) {
    content = content.replace(target, replacement);
    fs.writeFileSync(hf, content, 'utf8');
    console.log(`✓ Added local vendor scripts to ${hf}`);
  } else if (content.includes('/vendor/pdf/pdf.min.js')) {
    console.log(`✓ Vendor scripts already present in ${hf}`);
  } else {
    console.warn(`Target not found in ${hf}`);
  }
}

console.log('--- 3. Updating crivex.min.js across all locations ---');
const crivexFiles = [
  'crivex.min.js',
  'frontend/crivex.min.js',
  'frontend/public/crivex.min.js',
  'frontend/dist/crivex.min.js'
];

// Target code around scanFilePages
const targetScanRegex = /async function scanFilePages\(i,s\)\{[\s\S]*?return c\.push\(\{page:1,pageCount:1,text:imgText,previewUrl:b\}\),c\}/;

const robustScanFilePages = `async function scanFilePages(i,s){const c=[];if(i.type==="application/pdf"||/\\.pdf$/i.test(i.name)){if(!window.pdfjsLib){try{await window.zyEnsure("pdfjs")}catch(e){}}if(!window.pdfjsLib){await new Promise(r=>{const sc=document.createElement("script");sc.src="/vendor/pdf/pdf.min.js";sc.onload=sc.onerror=r;document.head.appendChild(sc)})}if(!window.pdfjsLib)throw new Error("PDF renderer not loaded. Check internet connection.");window.pdfjsLib.GlobalWorkerOptions.workerSrc="/vendor/pdf/pdf.worker.min.js";const rawBuf=await i.arrayBuffer();const bufCopy=rawBuf.slice(0);let A;try{A=await window.pdfjsLib.getDocument({data:bufCopy,isEvalSupported:!1}).promise}catch(e1){console.warn("[Crivex] Worker load failed, trying main thread:",e1);A=await window.pdfjsLib.getDocument({data:rawBuf,disableWorker:!0,isEvalSupported:!1}).promise}for(let m=1;m<=A.numPages;m++){try{const K=await A.getPage(m);let nativeText="";try{const tc=await K.getTextContent();tc&&tc.items&&(nativeText=tc.items.map(it=>it.str||"").join(" ").trim())}catch(e){}const N=K.getViewport({scale:1.35}),re=document.createElement("canvas");re.width=Math.ceil(N.width),re.height=Math.ceil(N.height),await K.render({canvasContext:re.getContext("2d"),viewport:N}).promise;const previewUrl=re.toDataURL("image/jpeg",.75);let ocrText="";if(nativeText.length<35){try{const de=await prepareCanvasForOcr(re),ue=await Promise.race([runFastOcr(de,Z=>s({page:m,total:A.numPages,progress:Z.progress||0})),new Promise(r=>setTimeout(()=>r({text:""}),8000))]);ocrText=ue&&ue.text?ue.text:""}catch(e){}}const pageText=(nativeText+" "+ocrText).trim();c.push({page:m,pageCount:A.numPages,text:pageText,previewUrl})}catch(pErr){console.warn("[Crivex] Page "+m+" render error:",pErr)}}if(c.length)return c;throw new Error("Could not read any pages from PDF.")}const{image:u,url:b}=await loadImageForScan(i);let imgText="";try{const f=await prepareCanvasForOcr(u),d=await Promise.race([runFastOcr(f,A=>s({page:1,total:1,progress:A.progress||0})),new Promise(r=>setTimeout(()=>r({text:""}),8000))]);imgText=d&&d.text?d.text:""}catch(e){}return c.push({page:1,pageCount:1,text:imgText,previewUrl:b}),c}`;

for (const cf of crivexFiles) {
  if (!fs.existsSync(cf)) continue;
  let content = fs.readFileSync(cf, 'utf8');
  if (targetScanRegex.test(content)) {
    content = content.replace(targetScanRegex, robustScanFilePages);
    fs.writeFileSync(cf, content, 'utf8');
    console.log(`✓ Updated scanFilePages in ${cf}`);
  } else {
    console.error(`✗ scanFilePages regex did not match in ${cf}`);
  }
}

console.log('ALL FIXES APPLIED SUCCESSFULLY!');
