const fs = require('fs');
const path = require('path');
const vm = require('vm');

const files = [
  path.resolve(__dirname, '../crivex.min.js'),
  path.resolve(__dirname, '../frontend/crivex.min.js'),
  path.resolve(__dirname, '../frontend/public/crivex.min.js')
];

const target = 'active for your enterprise workspace."))))),h("div"';
const fixed = 'active for your enterprise workspace.")))),h("div"';

files.forEach(f => {
  if (!fs.existsSync(f)) return;
  let code = fs.readFileSync(f, 'utf8');

  if (code.includes(target)) {
    code = code.replace(target, fixed);
    fs.writeFileSync(f, code, 'utf8');
    console.log(`[FIXED] Removed extra parenthesis in ${path.basename(f)}`);
  } else {
    console.log(`[CHECK] Target not found, checking AST for ${path.basename(f)}`);
  }

  // Parse check with vm.Script
  try {
    new vm.Script(code);
    console.log(`[AST_VALID] ✅ ${path.basename(f)} parses with ZERO syntax errors`);
  } catch (err) {
    console.error(`[AST_ERROR] ❌ ${path.basename(f)}: ${err.message}`);
  }
});
