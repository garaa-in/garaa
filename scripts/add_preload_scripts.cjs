const fs = require('fs');

const files = ['index.html', 'frontend/dist/index.html'];

for (const file of files) {
  if (!fs.existsSync(file)) continue;
  let content = fs.readFileSync(file, 'utf8');
  if (content.includes('pdf.min.js')) {
    console.log(`Already includes pdf.min.js in ${file}`);
    continue;
  }
  const target = '<script src="./crivex.min.js" defer></script>';
  const replacement = `<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"></script>
<script src="./crivex.min.js" defer></script>`;

  if (content.includes(target)) {
    content = content.replace(target, replacement);
    fs.writeFileSync(file, content, 'utf8');
    console.log(`✓ Added preloaded libraries to ${file}`);
  } else {
    console.error(`✗ Target not found in ${file}`);
  }
}
