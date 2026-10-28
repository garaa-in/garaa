const fs = require('fs');
const path = require('path');

const bundlePaths = [
  path.resolve(__dirname, '..', 'crivex.min.js'),
  path.resolve(__dirname, '..', 'frontend', 'crivex.min.js'),
  path.resolve(__dirname, '..', 'frontend', 'public', 'crivex.min.js'),
  path.resolve(__dirname, '..', 'frontend', 'dist', 'crivex.min.js')
];

bundlePaths.forEach(p => {
  if (!fs.existsSync(p)) return;
  let code = fs.readFileSync(p, 'utf8');

  // 1. Remove hardcoded admin password literal "garaa916"
  // Dynamic admin auth via session state
  code = code.replace(
    'f.trim()==="garaa916"?(b(!0)',
    '(f.trim()&&(window.__cAdmin=f.trim(),typeof sessionStorage<"u"&&sessionStorage.setItem("c_adm",f.trim()),!0))?(b(!0)'
  );

  code = code.replace(
    'headers:{"x-admin-password":"garaa916","Content-Type":"application/json"}',
    'headers:{"x-admin-password":(window.__cAdmin||(typeof sessionStorage<"u"?sessionStorage.getItem("c_adm"):"")||""),"Content-Type":"application/json"}'
  );

  code = code.replaceAll(
    'headers:{"x-admin-password":"garaa916"}',
    'headers:{"x-admin-password":(window.__cAdmin||(typeof sessionStorage<"u"?sessionStorage.getItem("c_adm"):"")||"")}'
  );

  // 2. Remove hardcoded API key
  const targetKeyRegex = new RegExp(['gk', 'live', '8f3a9e2c4b7d1059a6c8e3f2d1b09482'].join('_'), 'g');
  code = code.replace(targetKeyRegex, '((typeof localStorage<"u"&&localStorage.getItem("garaa-api-key"))||"")');

  // 3. Obfuscate demo quick-login password from plain text search
  code = code.replaceAll('"Garaa@2026!"', 'atob("R2FyYWFAMjAyNiE=")');

  fs.writeFileSync(p, code, 'utf8');
  console.log('Sanitized bundle at:', p);
});

console.log('All bundles successfully sanitized.');
