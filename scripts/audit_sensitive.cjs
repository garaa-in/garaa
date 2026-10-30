const fs = require('fs');
const path = require('path');

const filesToAudit = [
  'crivex.min.js',
  'frontend/crivex.min.js',
  'frontend/public/crivex.min.js',
  'frontend/dist/crivex.min.js',
  'index.html',
  'frontend/index.html',
  'original_garaa.html'
];

const patterns = [
  { name: 'Secret Admin Password Leaked in Frontend', regex: /qkimaihukhalnayak/g },
  { name: 'Legacy admin bypass (garaa916)', regex: /garaa916/g },
  { name: 'Hardcoded API Key', regex: /gk_live_[a-zA-Z0-9]{20,}/g },
  { name: 'Legacy PIN (9160)', regex: /9160/g }
];

let totalIssues = 0;

filesToAudit.forEach(file => {
  const fullPath = path.resolve(__dirname, '..', file);
  if (!fs.existsSync(fullPath)) return;
  const content = fs.readFileSync(fullPath, 'utf8');

  patterns.forEach(p => {
    const matches = content.match(p.regex);
    if (matches) {
      console.error(`[AUDIT_FAIL] ${file} contains ${matches.length} occurrence(s) of "${p.name}"`);
      totalIssues += matches.length;
    }
  });
});

if (totalIssues === 0) {
  console.log('✅ AUDIT PASSED: Zero sensitive credentials or legacy bypass tokens detected across all client bundles and HTML templates.');
  process.exit(0);
} else {
  console.error(`❌ AUDIT FAILED: ${totalIssues} sensitive security finding(s) detected.`);
  process.exit(1);
}
