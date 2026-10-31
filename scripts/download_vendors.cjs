const fs = require('fs');
const path = require('path');

const VENDORS = [
  {
    url: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    dest: ['frontend/public/vendor/pdf/pdf.min.js', 'frontend/dist/vendor/pdf/pdf.min.js', 'vendor/pdf/pdf.min.js']
  },
  {
    url: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    dest: ['frontend/public/vendor/pdf/pdf.worker.min.js', 'frontend/dist/vendor/pdf/pdf.worker.min.js', 'vendor/pdf/pdf.worker.min.js']
  },
  {
    url: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
    dest: ['frontend/public/vendor/tesseract/tesseract.min.js', 'frontend/dist/vendor/tesseract/tesseract.min.js', 'vendor/tesseract/tesseract.min.js']
  }
];

async function run() {
  for (const v of VENDORS) {
    console.log(`Downloading ${v.url}...`);
    const res = await fetch(v.url);
    if (!res.ok) throw new Error(`Failed to download ${v.url}: ${res.status}`);
    const text = await res.text();
    for (const d of v.dest) {
      const dir = path.dirname(d);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(d, text, 'utf8');
      console.log(`✓ Wrote ${text.length} bytes to ${d}`);
    }
  }
  console.log('ALL VENDOR ASSETS DOWNLOADED AND SYNCED!');
}

run().catch(err => {
  console.error('Download error:', err);
  process.exit(1);
});
