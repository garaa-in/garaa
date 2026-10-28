const fs = require('fs');

const js = fs.readFileSync('crivex.min.js', 'utf8');

const matches = [];
const patterns = [
  { name: 'Hardcoded admin password', regex: /garaa916/g },
  { name: 'Hardcoded API Key', regex: /gk_live_[a-zA-Z0-9]+/g },
  { name: 'Demo login password', regex: /Garaa@2026!/g },
  { name: 'Private PIN', regex: /9160/g }
];

patterns.forEach(p => {
  const m = js.match(p.regex);
  if (m) {
    matches.push({ name: p.name, count: m.length, sample: m[0] });
  }
});

console.log('Audit findings:', JSON.stringify(matches, null, 2));
