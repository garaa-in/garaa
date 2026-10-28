const fs = require('fs');
const path = require('path');
const esbuild = require('../frontend/node_modules/esbuild');

const indexHtmlPath = path.resolve(__dirname, '..', 'index.html');
const frontendIndexHtmlPath = path.resolve(__dirname, '..', 'frontend', 'index.html');
const rootMinJsPath = path.resolve(__dirname, '..', 'crivex.min.js');
const frontendPublicMinJsPath = path.resolve(__dirname, '..', 'frontend', 'public', 'crivex.min.js');
const frontendMinJsPath = path.resolve(__dirname, '..', 'frontend', 'crivex.min.js');

console.log('[1/5] Reading index.html...');
const html = fs.readFileSync(indexHtmlPath, 'utf8');

// Find the start of the inline scripts (after #root)
const startMarker = '<script>(()=>{var Tm=Object.create;';
const startIndex = html.indexOf(startMarker);
if (startIndex === -1) {
  throw new Error('Could not find startMarker in index.html');
}

const beforeHtml = html.slice(0, startIndex);
const afterHtml = html.slice(startIndex);

// Find each script block
const scriptRegex = /<script(?:\s+id=["'][^"']*["'])?>([\s\S]*?)<\/script>/gi;
let match;
const blocks = [];
while ((match = scriptRegex.exec(afterHtml)) !== null) {
  blocks.push(match[1]);
}
console.log(`[2/5] Extracted ${blocks.length} script blocks.`);

// Dynamic backend API router prefix with live Render backend default
const apiProxyPrefix = `
(function() {
  if (typeof window !== 'undefined' && !window.__crivexFetchIntercepted) {
    window.__crivexFetchIntercepted = true;
    var origFetch = window.fetch;
    window.fetch = function(input, init) {
      if (typeof input === 'string' && input.indexOf('/api/v1/') === 0) {
        var isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        var defaultRemote = isLocal ? '' : 'https://crivex-api.onrender.com';
        var base = (typeof window !== 'undefined' && window.CRIVEX_API_URL)
          ? window.CRIVEX_API_URL.replace(/\\/$/, '')
          : (typeof localStorage !== 'undefined' && localStorage.getItem('crivex-api-url')
              ? localStorage.getItem('crivex-api-url').replace(/\\/$/, '')
              : defaultRemote);
        if (base) {
          input = base + input;
        }
      }
      return origFetch.call(this, input, init);
    };
  }
})();
`;

// Combine blocks in exact sequence
let combinedJs = apiProxyPrefix + '\n;\n' + blocks.join('\n;\n');

console.log('[3/5] Minifying and mangling with esbuild...');
const minified = esbuild.transformSync(combinedJs, {
  minify: true,
  legalComments: 'none',
  target: 'es2020'
});

console.log(`Minified from ${combinedJs.length} bytes to ${minified.code.length} bytes.`);

// Write minified JS to outputs
fs.writeFileSync(rootMinJsPath, minified.code, 'utf8');
fs.writeFileSync(frontendMinJsPath, minified.code, 'utf8');

// Ensure frontend/public directory exists
const publicDir = path.resolve(__dirname, '..', 'frontend', 'public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}
fs.writeFileSync(frontendPublicMinJsPath, minified.code, 'utf8');

console.log('[4/5] Constructing protected HTML shell...');

// Anti-inspection deterrent guard & Live Render backend initialization
const shieldGuard = `
<!-- Crivex Core Security & Anti-Inspection Shield -->
<script>
window.CRIVEX_API_URL = 'https://crivex-api.onrender.com';
(function(){
  document.addEventListener('contextmenu', function(e) {
    e.preventDefault();
    return false;
  }, { capture: true });

  document.addEventListener('keydown', function(e) {
    var k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'u') {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    if (e.key === 'F12' || e.keyCode === 123) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === 'i' || k === 'j' || k === 'c')) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    if ((e.ctrlKey || e.metaKey) && k === 's') {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
  }, { capture: true });
})();
</script>
`;

let protectedHtml = beforeHtml;

// Inject shield guard inside <head> right before </head>
if (protectedHtml.includes('</head>')) {
  protectedHtml = protectedHtml.replace('</head>', shieldGuard + '</head>');
}

// Append the external minified script tag and close body/html
protectedHtml += `<script src="./crivex.min.js" defer></script>\n</body>\n</html>\n`;

console.log('[5/5] Writing protected index.html and frontend/index.html...');
fs.writeFileSync(indexHtmlPath, protectedHtml, 'utf8');
fs.writeFileSync(frontendIndexHtmlPath, protectedHtml, 'utf8');

console.log('Done! Protected HTML length:', protectedHtml.length, 'lines:', protectedHtml.split('\n').length);
