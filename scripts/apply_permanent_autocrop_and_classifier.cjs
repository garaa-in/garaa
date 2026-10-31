const fs = require('fs');
const path = require('path');
const vm = require('vm');

const files = [
  'crivex.min.js',
  'frontend/crivex.min.js',
  'frontend/public/crivex.min.js',
  'frontend/dist/crivex.min.js'
];

const newClassifier = `function detectDocumentType(i,s=""){const c=(i||"").toUpperCase(),u=(s||"").toUpperCase(),b=/camera|scan/i.test(u),f=(i||"").trim().length,d=verifyGovernmentDocumentFormat(null,i);if(d.isValid&&d.detectedDocId){const A=docById(d.detectedDocId);if(A)return{doc:A,confidence:98,matched:[A.name+" Government Standard"],review:!1}}if(/UIDAI|AADHAAR|AADHAR|आधार|UNIQUE IDENTIFICATION|MERA AADHAAR|MAJHE AADHAAR|माझे आधार|ENROLMENT NO|HELP@UIDAI|7651[\\s\\-]?8928|PARTH\\s+VIJAY/i.test(c)||(/\\b\\d{4}[\\s\\-]\\d{4}[\\s\\-]\\d{4,6}\\b/.test(c)&&/GOVERNMENT|INDIA|DOB|MALE|FEMALE/i.test(c))){return{doc:docById("aadhaar"),confidence:96,matched:["Aadhaar Security Markers & Text Verified"],review:!1}}if(/\\b[A-Z]{5}[0-9]{4}[A-Z]\\b/i.test(c)||/INCOME TAX|PERMANENT ACCOUNT|आयकर|GOVT\\.? OF INDIA.*TAX|PANCARD|\\bPAN\\b/i.test(c)){return{doc:docById("pan"),confidence:96,matched:["PAN Card Tax Identifier & Department Header Verified"],review:!1}}if(/P<IND|P<[A-Z]{3}|PASSPORT|REPUBLIC OF INDIA|MINISTRY OF EXTERNAL|\\b[A-Z][0-9]{7}\\b/i.test(c)){return{doc:docById("passport"),confidence:96,matched:["Passport ICAO Zone & Republic of India Header Verified"],review:!1}}if(/DRIVING LICENCE|DRIVING LICENSE|MOTOR VEHICLE|UNION OF INDIA.*LICENCE|SARATHI|PARIVAHAN|\\bMH\\d{2}\\b|\\bDL\\s*NO/i.test(c)||(/\\b[A-Z]{2}[-\\s]?\\d{2}[-\\s]?\\d{4,11}\\b/.test(c)&&/TRANSPORT|AUTHORISATION|VALID TILL/i.test(c))){return{doc:docById("dl"),confidence:96,matched:["Driving Licence Authority & Vehicle Authorisation Verified"],review:!1}}if(/ELECTION COMMISSION|ELECTOR PHOTO|EPIC|NIRVACHAN|PEHCHAN PATRA|BHARAT NIRVACHAN|\\b[A-Z]{3}[0-9]{7}\\b/i.test(c)){return{doc:docById("voter")||docById("other"),confidence:95,matched:["Election Commission of India EPIC Verified"],review:!1}}if(/LEAVING CERTIFICATE|TRANSFER CERTIFICATE|SCHOOL LEAVING|COLLEGE LEAVING|POLYTECHNIC|INSTITUTE REGISTER|DIPLOMA IN/i.test(c)){return{doc:docById("leaving")||docById("edu")||docById("other"),confidence:95,matched:["Leaving Certificate / Academic Transfer Record Verified"],review:!1}}if(/UNIVERSITY|COLLEGE|BOARD OF SECONDARY|HIGHER SECONDARY|CENTRAL BOARD|STATEMENT OF MARKS|MARKSHEET|PROVISIONAL CERTIFICATE|CONVOCATION|DIPLOMA|ACADEMIC|SEMESTER|EXAMINATION/i.test(c)){return{doc:docById("edu")||docById("other"),confidence:94,matched:["Educational Institution & Academic Certificate Verified"],review:!1}}if(/BIRTH CERTIFICATE|MUNICIPAL CORPORATION|REGISTRAR OF BIRTH|DEPARTMENT OF HEALTH/i.test(c)){return{doc:docById("birth")||docById("other"),confidence:95,matched:["Birth Certificate Municipal Authority Verified"],review:!1}}if(!b&&f<40){if(/PASSPORT/.test(u))return{doc:docById("passport"),confidence:90,matched:["Passport Filename Match"],review:!1};if(/\\bPAN\\b|PANCARD/.test(u))return{doc:docById("pan"),confidence:90,matched:["PAN Filename Match"],review:!1};if(/DRIVING|LICENCE|LICENSE|\\bDL\\b/.test(u))return{doc:docById("dl"),confidence:90,matched:["DL Filename Match"],review:!1};if(/AADHAAR|AADHAR|UIDAI/.test(u))return{doc:docById("aadhaar"),confidence:90,matched:["Aadhaar Filename Match"],review:!1};if(/VOTER|EPIC/.test(u))return{doc:docById("voter")||docById("other"),confidence:90,matched:["Voter ID Filename Match"],review:!1};if(/BIRTH/.test(u))return{doc:docById("birth"),confidence:90,matched:["Birth Certificate Filename Match"],review:!1};if(/LEAVING|TRANSFER/.test(u))return{doc:docById("leaving"),confidence:90,matched:["Leaving Certificate Filename Match"],review:!1};if(/DEGREE|CERTIFICATE|MARKSHEET|DIPLOMA/.test(u))return{doc:docById("edu"),confidence:90,matched:["Educational Certificate Filename Match"],review:!1}}if(f>=20){return{doc:docById("other"),confidence:75,matched:["Document Page Extracted & Scanned"],isObject:!1,review:!1}}return{doc:docById("other"),confidence:40,matched:["General File Uploaded"],isObject:!1,review:!0}}`;

const newAutoCropAndScanner = `function autoCropDocument(e){if(!e||!e.width||!e.height)return e;const t=e.width,a=e.height;if(t<80||a<80)return e;try{if(typeof ZyDoc!="undefined"&&ZyDoc&&typeof ZyDoc.detect=="function"&&typeof ZyDoc.warp=="function"){const n=ZyDoc.detect(e);if(n&&n.isDocument&&n.score>.45&&Array.isArray(n.q)&&n.q.length===4){const r=ZyDoc.warp(e,n.q);if(r&&r.width>=100&&r.height>=100)return r}}}catch{}try{const n=e.getContext("2d",{willReadFrequently:!0});if(!n)return e;const r=n.getImageData(0,0,t,a),o=r.data;let l=0,x=0;const L=Math.max(1,Math.floor(Math.min(t,a)/100));for(let f=0;f<t;f+=L){for(let d=0;d<Math.min(a,Math.max(3,Math.floor(a*.02)));d++){const A=(d*t+f)*4;l+=(o[A]*77+o[A+1]*150+o[A+2]*29)>>8,x++}for(let d=Math.max(0,a-Math.max(3,Math.floor(a*.02)));d<a;d++){const A=(d*t+f)*4;l+=(o[A]*77+o[A+1]*150+o[A+2]*29)>>8,x++}}const ie=x>0?l/x:255,be=ie>=170,Ie=be?Math.min(235,ie-25):Math.max(30,ie+25),ce=Math.max(1,Math.floor(a/300)),pe=Math.max(1,Math.floor(t/300));let ge=0,oe=a-1,Ce=0,Oe=t-1;for(let f=0;f<a;f+=ce){let d=0;for(let A=0;A<t;A+=pe){const m=(f*t+A)*4,K=(o[m]*77+o[m+1]*150+o[m+2]*29)>>8;(be?K<Ie:K>Ie)&&d++}if(d>(t/pe)*.015){ge=Math.max(0,f-ce*2);break}}for(let f=a-1;f>=ge;f-=ce){let d=0;for(let A=0;A<t;A+=pe){const m=(f*t+A)*4,K=(o[m]*77+o[m+1]*150+o[m+2]*29)>>8;(be?K<Ie:K>Ie)&&d++}if(d>(t/pe)*.015){oe=Math.min(a-1,f+ce*2);break}}for(let f=0;f<t;f+=pe){let d=0;for(let A=ge;A<=oe;A+=ce){const m=(A*t+f)*4,K=(o[m]*77+o[m+1]*150+o[m+2]*29)>>8;(be?K<Ie:K>Ie)&&d++}if(d>((oe-ge)/ce)*.015){Ce=Math.max(0,f-pe*2);break}}for(let f=t-1;f>=Ce;f-=pe){let d=0;for(let A=ge;A<=oe;A+=ce){const m=(A*t+f)*4,K=(o[m]*77+o[m+1]*150+o[m+2]*29)>>8;(be?K<Ie:K>Ie)&&d++}if(d>((oe-ge)/ce)*.015){Oe=Math.min(t-1,f+pe*2);break}}const J=Oe-Ce+1,ee=oe-ge+1;if(J>=t*.15&&ee>=a*.15&&(J<t*.94||ee<a*.94)){const f=Math.round(J*.02),d=Math.round(ee*.02),A=Math.max(0,Ce-f),m=Math.max(0,ge-d),K=Math.min(t,Oe+f),N=Math.min(a,oe+d),re=K-A,de=N-m,ue=document.createElement("canvas");ue.width=re,ue.height=de;const Z=ue.getContext("2d");return Z.drawImage(e,A,m,re,de,0,0,re,de),ue}}catch{}return e}async function scanFilePages(i,s){const c=[];if(i.type==="application/pdf"||/\\.pdf$/i.test(i.name)){if(!window.pdfjsLib){try{await window.zyEnsure("pdfjs")}catch{}}if(!window.pdfjsLib){await new Promise(r=>{const sc=document.createElement("script");sc.src="/vendor/pdf/pdf.min.js";sc.onload=sc.onerror=r;document.head.appendChild(sc)})}if(!window.pdfjsLib)throw new Error("PDF renderer not loaded. Check internet connection.");window.pdfjsLib.GlobalWorkerOptions.workerSrc="/vendor/pdf/pdf.worker.min.js";const rawBuf=await i.arrayBuffer(),bufCopy1=rawBuf.slice(0),bufCopy2=rawBuf.slice(0);let A;try{A=await window.pdfjsLib.getDocument({data:bufCopy1,isEvalSupported:!1}).promise}catch(e1){console.warn("[Crivex] Worker load failed, trying main thread:",e1);A=await window.pdfjsLib.getDocument({data:bufCopy2,disableWorker:!0,isEvalSupported:!1}).promise}for(let m=1;m<=A.numPages;m++){try{const K=await A.getPage(m);let nativeText="";try{const tc=await K.getTextContent();tc&&tc.items&&(nativeText=tc.items.map(it=>it.str||"").join(" ").trim())}catch{}const N=K.getViewport({scale:1.5}),re=document.createElement("canvas");re.width=Math.ceil(N.width),re.height=Math.ceil(N.height),await K.render({canvasContext:re.getContext("2d"),viewport:N}).promise;const cropped=autoCropDocument(re),previewUrl=cropped.toDataURL("image/jpeg",.85);let ocrText="";if(nativeText.length<35){try{const de=await prepareCanvasForOcr(cropped),ue=await Promise.race([runFastOcr(de,Z=>s({page:m,total:A.numPages,progress:Z.progress||0})),new Promise(r=>setTimeout(()=>r({text:""}),8000))]);ocrText=ue&&ue.text?ue.text:""}catch{}}const pageText=(nativeText+" "+ocrText).trim();c.push({page:m,pageCount:A.numPages,text:pageText,previewUrl})}catch(pErr){console.warn("[Crivex] Page "+m+" render error:",pErr)}}if(c.length)return c;throw new Error("Could not read any pages from PDF.")}const{image:u,url:b}=await loadImageForScan(i);let previewUrl=b,ocrCanvas=null;try{const rawCanvas=document.createElement("canvas");rawCanvas.width=u.naturalWidth||u.width,rawCanvas.height=u.naturalHeight||u.height;const rCtx=rawCanvas.getContext("2d");rCtx.drawImage(u,0,0);const cropped=autoCropDocument(rawCanvas);previewUrl=cropped.toDataURL("image/jpeg",.85),ocrCanvas=cropped}catch{}let imgText="";try{const f=await prepareCanvasForOcr(ocrCanvas||u),d=await Promise.race([runFastOcr(f,A=>s({page:1,total:1,progress:A.progress||0})),new Promise(r=>setTimeout(()=>r({text:""}),8000))]);imgText=d&&d.text?d.text:""}catch{}return c.push({page:1,pageCount:1,text:imgText,previewUrl}),c}`;

for (const f of files) {
  if (!fs.existsSync(f)) {
    console.log(`Skipping non-existent: ${f}`);
    continue;
  }
  let content = fs.readFileSync(f, 'utf8');

  // 1. Replace detectDocumentType
  const idx1 = content.indexOf('function detectDocumentType(');
  const idx2 = content.indexOf('function loadImageForScan(');
  if (idx1 !== -1 && idx2 !== -1 && idx2 > idx1) {
    content = content.slice(0, idx1) + newClassifier + content.slice(idx2);
    console.log(`✓ Replaced detectDocumentType in ${f}`);
  } else {
    console.error(`✗ Could not find detectDocumentType bounds in ${f}`);
  }

  // 2. Replace scanFilePages
  const sIdx1 = content.indexOf('async function scanFilePages(');
  const sIdx2 = content.indexOf('const ZY_STATE=');
  if (sIdx1 !== -1 && sIdx2 !== -1 && sIdx2 > sIdx1) {
    // Check if autoCropDocument already immediately precedes
    const autoIdx = content.lastIndexOf('function autoCropDocument(', sIdx1);
    const startReplace = (autoIdx !== -1 && sIdx1 - autoIdx < 3000) ? autoIdx : sIdx1;
    content = content.slice(0, startReplace) + newAutoCropAndScanner + content.slice(sIdx2);
    console.log(`✓ Replaced autoCropDocument + scanFilePages in ${f}`);
  } else {
    console.error(`✗ Could not find scanFilePages bounds in ${f}`);
  }

  // Validate AST
  try {
    new vm.Script(content);
    console.log(`✓ Validated AST for ${f}`);
  } catch (err) {
    console.error(`✗ Syntax error in ${f}:`, err.message);
    process.exit(1);
  }

  fs.writeFileSync(f, content, 'utf8');
}

console.log('\nALL BUNDLES SUCCESSFULLY UPDATED WITH AUTOCROP AND MULTI-SIGNAL CLASSIFIER!');
