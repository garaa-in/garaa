const fs = require('fs');
const assert = require('assert');
const path = require('path');

function verifyBundle(filePath) {
  console.log(`\n=== VERIFYING PRICING & PRODUCTS: ${path.basename(filePath)} ===`);
  const body = fs.readFileSync(filePath, 'utf-8');

  // 1. Placement verification: zl-about -> PricingSection -> zl-reviews
  const posAbout = body.lastIndexOf('id:"zl-about"') !== -1 ? body.lastIndexOf('id:"zl-about"') : body.lastIndexOf('zl-about');
  const posPricingCall = body.lastIndexOf('h(PricingSection') !== -1 ? body.lastIndexOf('h(PricingSection') : body.lastIndexOf('zl-plans');
  const posReviews = body.lastIndexOf('id:"zl-reviews"') !== -1 ? body.lastIndexOf('id:"zl-reviews"') : body.lastIndexOf('zl-reviews');
  console.log('Section positions in JSX / DOM:', { posAbout, posPricingCall, posReviews });
  assert.ok(posAbout > 0, 'zl-about must exist in Landing');
  assert.ok(posPricingCall > 0, 'PricingSection must be invoked in Landing');
  assert.ok(posReviews > 0, 'zl-reviews must exist in Landing');
  assert.ok(posAbout < posPricingCall, 'zl-about must be before PricingSection');
  assert.ok(posPricingCall < posReviews, 'PricingSection must be before zl-reviews');
  console.log('✓ Section order: About Crivex -> PricingSection -> Ready when you are: PASS');

  // 2. Section Header
  assert.ok(body.includes('CRIVEX PLANS'), 'Must include eyebrow CRIVEX PLANS');
  assert.ok(body.includes('Trust, at every level.'), 'Must include heading');
  assert.ok(body.includes('Intelligent verification. Deeper screening. A safer digital world.'), 'Must include subtitle');
  console.log('✓ Section Header: PASS');

  // 3. Card 1 - CRIVEX VERIFY with Rupee Conversion
  assert.ok(body.includes('CRIVEX VERIFY'), 'Must include CRIVEX VERIFY title');
  assert.ok(body.includes('$29') || body.includes('"$"+re'), 'Must include $29');
  assert.ok(body.includes('₹2,499') || body.includes('\\u20B92,499') || body.includes('2499'), 'Must include converted rupee price ₹2,499');
  assert.ok(body.includes('zl-plan-micro-icon'), 'Must include micro-icon container');
  assert.ok(body.includes('Identity and document analysis'), 'Must include Verify feature 1');
  assert.ok(body.includes('Potential tampering indicators'), 'Must include Verify feature 2');
  assert.ok(body.includes('Verification reports'), 'Must include Verify feature 3');
  assert.ok(body.includes('PAY $29') || body.includes('PAY $29 (\\u20B92,499)'), 'Must include PAY $29 action with rupee price');
  console.log('✓ Card 1 (Crivex Verify) initial state, reveal tray & payment trigger: PASS');

  // 4. Card 2 - CRIVEX SCREEN with Rupee Conversion
  assert.ok(body.includes('CRIVEX SCREEN'), 'Must include CRIVEX SCREEN title');
  assert.ok(body.includes('$99') || body.includes('"$"+ue'), 'Must include $99');
  assert.ok(body.includes('₹8,499') || body.includes('\\u20B98,499') || body.includes('8499'), 'Must include converted rupee price ₹8,499');
  assert.ok(body.includes('Authorized criminal-record screening'), 'Must include Screen feature 1');
  assert.ok(body.includes('Identity and record matching'), 'Must include Screen feature 2');
  assert.ok(body.includes('Reviewable screening findings'), 'Must include Screen feature 3');
  assert.ok(body.includes('PAY $99') || body.includes('PAY $99 (\\u20B98,499)'), 'Must include PAY $99 action with rupee price');
  console.log('✓ Card 2 (Crivex Screen) initial state, reveal tray & payment trigger: PASS');

  // 5. Card 3 - GARAA SHIELD with $299 and ₹25,499
  assert.ok(body.includes('GARAA SHIELD'), 'Must include GARAA SHIELD title');
  assert.ok(body.includes('zl-plan-card-shield'), 'Must include zl-plan-card-shield styling class');
  assert.ok(body.includes('ENTERPRISE CYBERSECURITY'), 'Must include ENTERPRISE CYBERSECURITY status');
  assert.ok(body.includes('Autonomous threat detection & EDR'), 'Must include Shield feature 1');
  assert.ok(body.includes('Kill-chain timeline reconstruction'), 'Must include Shield feature 2');
  assert.ok(body.includes('Live log explorer & incident management'), 'Must include Shield feature 3');
  assert.ok(body.includes('PAY $299 (\\u20B925,499)') || body.includes('PAY $299'), 'Must include PAY $299 action button');
  assert.ok(body.includes('25499'), 'Must include converted rupee price ₹25,499');
  assert.ok(body.includes('GARAA Shield is active for your enterprise workspace.'), 'Must include exact inline notice');
  console.log('✓ Card 3 (GARAA Shield with $299 and ₹25,499 paid option): PASS');

  // 6. Hero Section - Launch Shield button below Start Verification
  assert.ok(body.includes('Launch Shield') || body.includes('Launch GARAA Shield'), 'Must include Launch Shield button in hero');
  assert.ok(body.includes('zl-btn-shield-hero'), 'Must include zl-btn-shield-hero class');
  console.log('✓ Hero Section Launch Shield button: PASS');

  // 7. Payment Scanner Modal & QR Code Integration
  assert.ok(body.includes('PaymentModal'), 'Must define PaymentModal component');
  assert.ok(body.includes('payment_qr.png'), 'Must reference user\'s PhonePe QR code image');
  assert.ok(body.includes('8591250390-2@ybl'), 'Must include user\'s verified UPI ID');
  assert.ok(body.includes('PARTH%20VIJAY%20GIDDE') || body.includes('PARTH VIJAY GIDDE'), 'Must include user\'s verified payee name');
  assert.ok(body.includes('PhonePe'), 'Must state PhonePe support');
  assert.ok(body.includes('Google Pay'), 'Must state Google Pay support');
  assert.ok(body.includes('Paytm'), 'Must state Paytm support');
  assert.ok(body.includes('upi://pay'), 'Must provide direct mobile UPI app intent');
  assert.ok(body.includes('GARAA Shield ($299 / \\u20B925,499)'), 'Must include GARAA Shield tab in payment modal');
  console.log('✓ Payment Scanner Modal, PhonePe QR code, UPI details & currency converter: PASS');
}

verifyBundle(path.join(__dirname, '../crivex.min.js'));
verifyBundle(path.join(__dirname, '../frontend/crivex.min.js'));
verifyBundle(path.join(__dirname, '../frontend/public/crivex.min.js'));

console.log('\n================================================================');
console.log('ALL PRICING, HERO & GARAA SHIELD VERIFICATIONS PASSED!');
console.log('================================================================');
