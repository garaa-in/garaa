const fs = require('fs');
const path = require('path');
const vm = require('vm');

const files = [
  'crivex.min.js',
  'frontend/crivex.min.js',
  'frontend/public/crivex.min.js',
  'frontend/dist/crivex.min.js'
];

for (const f of files) {
  if (!fs.existsSync(f)) {
    console.log(`Skipping non-existent: ${f}`);
    continue;
  }
  let content = fs.readFileSync(f, 'utf8');

  // 1. Update PaymentModal with shield plan definition and tabs
  const oldModalRe = 're={verify:{name:"Crivex Verify",tag:"CORE VERIFIER",usd:"$29 / month",usdNum:29,inr:"\\u20B92,499",inrNum:2499,rate:"1 USD \\u2248 \\u20B986.17 INR",desc:"Full monthly access to AI-assisted document verification and anomaly detection.",appLink:"upi://pay?pa=8591250390-2@ybl&pn=PARTH%20VIJAY%20GIDDE&am=2499&cu=INR&tn=Crivex%20Verify%20Subscription"},screen:{name:"Crivex Screen",tag:"DEEP SCREENING",usd:"$99 / month",usdNum:99,inr:"\\u20B98,499",inrNum:8499,rate:"1 USD \\u2248 \\u20B985.85 INR",desc:"Dedicated monthly access to authorized criminal-record screening workflows.",appLink:"upi://pay?pa=8591250390-2@ybl&pn=PARTH%20VIJAY%20GIDDE&am=8499&cu=INR&tn=Crivex%20Screen%20Subscription"}}';
  const newModalRe = 're={verify:{name:"Crivex Verify",tag:"CORE VERIFIER",usd:"$29 / month",usdNum:29,inr:"\\u20B92,499",inrNum:2499,rate:"1 USD \\u2248 \\u20B986.17 INR",desc:"Full monthly access to AI-assisted document verification and anomaly detection.",appLink:"upi://pay?pa=8591250390-2@ybl&pn=PARTH%20VIJAY%20GIDDE&am=2499&cu=INR&tn=Crivex%20Verify%20Subscription"},screen:{name:"Crivex Screen",tag:"DEEP SCREENING",usd:"$99 / month",usdNum:99,inr:"\\u20B98,499",inrNum:8499,rate:"1 USD \\u2248 \\u20B985.85 INR",desc:"Dedicated monthly access to authorized criminal-record screening workflows.",appLink:"upi://pay?pa=8591250390-2@ybl&pn=PARTH%20VIJAY%20GIDDE&am=8499&cu=INR&tn=Crivex%20Screen%20Subscription"},shield:{name:"GARAA Shield",tag:"ENTERPRISE CYBERSECURITY",usd:"$299 / month",usdNum:299,inr:"\\u20B925,499",inrNum:25499,rate:"1 USD \\u2248 \\u20B985.28 INR",desc:"Autonomous AI threat detection, investigation tools, kill-chain correlation, and incident response platform.",appLink:"upi://pay?pa=8591250390-2@ybl&pn=PARTH%20VIJAY%20GIDDE&am=25499&cu=INR&tn=GARAA%20Shield%20Subscription"}}';
  if (content.includes(oldModalRe)) {
    content = content.replace(oldModalRe, newModalRe);
    console.log(`✓ [${f}] PaymentModal plans updated with shield`);
  }

  // Update tabs in PaymentModal
  const oldTabs = 'h("button",{type:"button",className:"zl-pay-tab"+(u==="screen"?" active":""),onClick:()=>{b("screen"),N("idle")}},"Crivex Screen ($99 / \\u20B98,499)"))';
  const newTabs = 'h("button",{type:"button",className:"zl-pay-tab"+(u==="screen"?" active":""),onClick:()=>{b("screen"),N("idle")}},"Crivex Screen ($99 / \\u20B98,499)"),h("button",{type:"button",className:"zl-pay-tab"+(u==="shield"?" active":""),onClick:()=>{b("shield"),N("idle")}},"GARAA Shield ($299 / \\u20B925,499)"))';
  if (content.includes(oldTabs)) {
    content = content.replace(oldTabs, newTabs);
    console.log(`✓ [${f}] PaymentModal tabs updated with shield tab`);
  }

  // Update success button text in PaymentModal
  const oldConfirmBtn = 'h("button",{type:"button",className:"zl-pay-btn-confirm",onClick:()=>{s(),c&&c(u)}},"Launch Workspace Now \\u2192")';
  const newConfirmBtn = 'h("button",{type:"button",className:"zl-pay-btn-confirm",onClick:()=>{s(),c&&c(u)}},u==="shield"?"Launch GARAA Shield Now \\u2192":"Launch Workspace Now \\u2192")';
  if (content.includes(oldConfirmBtn)) {
    content = content.replace(oldConfirmBtn, newConfirmBtn);
    console.log(`✓ [${f}] PaymentModal confirm button dynamic text updated`);
  }

  // 2. In PricingSection: add count-up for shieldUsd (299) and shieldInr (25499)
  const oldCountUps = 'const re=useCountUp(29,1,1300,m),de=useCountUp(2499,100,1400,m),ue=useCountUp(99,1,1300,m),Z=useCountUp(8499,500,1400,m),';
  const newCountUps = 'const re=useCountUp(29,1,1300,m),de=useCountUp(2499,100,1400,m),ue=useCountUp(99,1,1300,m),Z=useCountUp(8499,500,1400,m),shieldUsd=useCountUp(299,10,1300,m),shieldInr=useCountUp(25499,1000,1400,m),';
  if (content.includes(oldCountUps)) {
    content = content.replace(oldCountUps, newCountUps);
    console.log(`✓ [${f}] PricingSection count-up added for shield $299 and ₹25,499`);
  }

  // 3. Update Card 3 (GARAA Shield): replace ENTERPRISE / WORKSPACE and LAUNCH SHIELD with $299 / MONTH, ₹25,499, and PAY $299 (₹25,499)
  const oldCard3Price = 'h("div",{className:"zl-plan-price-wrap"},h("span",{className:"zl-plan-price",style:{color:"#7c3aed"}},"ENTERPRISE"),h("span",{className:"zl-plan-period"},"/ WORKSPACE"),h("span",{className:"zl-plan-inr",style:{color:"#15803d",fontWeight:700}},"● ACTIVE"))';
  const newCard3Price = 'h("div",{className:"zl-plan-price-wrap"},h("span",{className:"zl-plan-price"},"$"+shieldUsd),h("span",{className:"zl-plan-period"},"/ MONTH"),h("span",{className:"zl-plan-inr",title:"Converted price in Indian Rupees"},"\\u20B9"+shieldInr.toLocaleString("en-IN")))';
  if (content.includes(oldCard3Price)) {
    content = content.replace(oldCard3Price, newCard3Price);
    console.log(`✓ [${f}] Card 3 price wrap updated to $299 / MONTH and ₹25,499`);
  }

  const oldCard3Btn = 'h("button",{type:"button",className:"zl-plan-btn zl-plan-btn-primary",style:{background:"linear-gradient(135deg, #1e1b4b 0%, #4338ca 50%, #6d28d9 100%)",color:"#ffffff",border:"none",fontWeight:800},onClick:ve(()=>{window.location.href="/shield"}),"aria-label":"LAUNCH SHIELD"},h("span",{className:"zl-plan-btn-text"},"LAUNCH SHIELD"),h("span",{className:"zl-plan-btn-arrow","aria-hidden":"true"},"↗"))';
  const newCard3Btn = 'h("button",{type:"button",className:"zl-plan-btn zl-plan-btn-primary zl-plan-btn-shield",style:{background:"linear-gradient(135deg, #1e1b4b 0%, #4338ca 50%, #6d28d9 100%)",color:"#ffffff",border:"none",fontWeight:800},onClick:ve(()=>A("shield")),"aria-label":"Pay $299 (\\u20B925,499) for GARAA Shield"},h("span",null,"PAY $299 (\\u20B925,499)"),h("span",{className:"zl-plan-btn-arrow","aria-hidden":"true"},"\\u2197"))';
  if (content.includes(oldCard3Btn)) {
    content = content.replace(oldCard3Btn, newCard3Btn);
    console.log(`✓ [${f}] Card 3 button updated to PAY $299 (₹25,499)`);
  }

  // Update Card 3 container attributes
  const oldCard3Container = 'className:"zl-plan-card zl-plan-card-shield interactive"+U+(c==="tracex"?" is-expanded":""),style:{transitionDelay:"560ms"},role:"button",tabIndex:0,"aria-label":"GARAA Shield - Enterprise Cybersecurity",onClick:V("tracex",()=>{window.location.href="/shield"}),onKeyDown:se=>{(se.key==="Enter"||se.key===" ")&&(se.preventDefault(),window.location.href="/shield")}';
  const newCard3Container = 'className:"zl-plan-card zl-plan-card-shield interactive"+U+(c==="shield"?" is-expanded":""),style:{transitionDelay:"560ms"},role:"button",tabIndex:0,"aria-label":"GARAA Shield - $299 per month (\\u20B925,499 INR) - Enterprise Cybersecurity - Click to pay and activate",onClick:V("shield",()=>A("shield")),onKeyDown:se=>{(se.key==="Enter"||se.key===" ")&&(se.preventDefault(),A("shield"))}';
  if (content.includes(oldCard3Container)) {
    content = content.replace(oldCard3Container, newCard3Container);
    console.log(`✓ [${f}] Card 3 container click handler updated to open payment modal for shield`);
  }

  // Update onSuccessWorkspace in PricingSection
  const oldSuccessWorkspace = 'onSuccessWorkspace:se=>{A(null),se==="screen"?s&&s():i&&i()}';
  const newSuccessWorkspace = 'onSuccessWorkspace:se=>{A(null),se==="shield"?window.location.href="/shield":se==="screen"?s&&s():i&&i()}';
  if (content.includes(oldSuccessWorkspace)) {
    content = content.replace(oldSuccessWorkspace, newSuccessWorkspace);
    console.log(`✓ [${f}] PricingSection onSuccessWorkspace updated to launch /shield upon payment`);
  }

  // 4. In Hero Section: Add "Launch Shield" button below "Start Verification"
  const oldHeroBtn = 'h("button",{className:"zl-btn",onClick:f},"Start Verification",h("i",null,"\\u2192"))';
  const newHeroBtns = 'h("div",{style:{display:"flex",flexDirection:"column",gap:10}},h("button",{className:"zl-btn",onClick:f},"Start Verification",h("i",null,"\\u2192")),h("button",{className:"zl-btn zl-btn-shield-hero",style:{background:"linear-gradient(135deg, #1e1b4b 0%, #4338ca 50%, #6d28d9 100%)",color:"#ffffff",boxShadow:"0 4px 14px rgba(99,102,241,0.35)",border:"none"},onClick:()=>{window.location.href="/shield"}},"Launch Shield",h("i",null,"\\u2197")))';
  
  // Make sure we only replace the one in zl-hero-foot
  const heroFootIdx = content.indexOf('zl-wrap zl-hero-foot');
  if (heroFootIdx !== -1) {
    const btnIdx = content.indexOf(oldHeroBtn, heroFootIdx);
    if (btnIdx !== -1 && btnIdx - heroFootIdx < 1200) {
      content = content.slice(0, btnIdx) + newHeroBtns + content.slice(btnIdx + oldHeroBtn.length);
      console.log(`✓ [${f}] Hero section updated with Launch Shield button below Start Verification`);
    } else {
      console.warn(`! [${f}] oldHeroBtn not found near zl-hero-foot`);
    }
  } else {
    console.warn(`! [${f}] zl-hero-foot not found`);
  }

  // Validate AST
  try {
    new vm.Script(content);
    console.log(`✓ [${f}] AST validation passed!`);
  } catch (err) {
    console.error(`✗ [${f}] AST error:`, err.message);
    process.exit(1);
  }

  fs.writeFileSync(f, content, 'utf8');
}

console.log('\nALL BUNDLES SUCCESSFULLY UPDATED WITH SHIELD PRICING AND HERO BUTTON!');
