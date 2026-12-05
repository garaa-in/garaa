(() => {
  'use strict';

  const assets = new URL('.', document.currentScript.src);
  const fields = [
    ['holder', 'Holder name', 'certificate holder|holder name|recipient name|awarded to|presented to|certifies that|name'],
    ['serial', 'Certificate ID', 'certificate (?:id|number|no\\.?)|serial (?:number|no\\.?)|credential id|registration (?:number|no\\.?)'],
    ['issuer', 'Issuer', 'issuing (?:institution|organi[sz]ation|authority)|issued by|issuer|institution'],
    ['title', 'Qualification', 'certificate title|qualification|program(?:me)?|course|degree'],
    ['issued', 'Issue date', 'date of issue|issued on|issue date|date issued'],
    ['expires', 'Expiry date', 'expiry date|expiration date|expires on|valid until'],
    ['signatory', 'Signatory', 'signed by|signatory|authori[sz]ed signatory'],
  ];
  const allLabels = fields.map(field => field[2]).join('|') + '|completed an? internship|has successfully completed|completed the|successfully completed';
  const nextField = '(?=\\s+(?:' + allLabels + ')(?:\\s*[:#–—-]|\\s+)|\\n|$)';
  let qrLoader;

  window.GaraaLooksLikeCertificate = text => {
    const words = (text || '').replace(/\s+/g, ' ');
    if (/\b(?:birth|death|school leaving|transfer) certificate\b/i.test(words)) return false;
    return /\bcertificate\s+of\s+(?:internship|completion|achievement|participation|training|appreciation|employment)\b/i.test(words) ||
      /\b(?:internship|training|completion|professional|course) certificate\b/i.test(words) ||
      (/\bcertificate\b/i.test(words) && /\b(?:presented to|awarded to|successfully completed)\b/i.test(words));
  };

  function loadQr() {
    if (window.jsQR) return Promise.resolve(window.jsQR);
    qrLoader ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('jsqr/jsQR.js', assets);
      script.onload = () => window.jsQR ? resolve(window.jsQR) : reject(new Error('QR decoder unavailable.'));
      script.onerror = () => reject(new Error('QR decoder unavailable.'));
      document.head.append(script);
    }).catch(error => {
      qrLoader = undefined;
      throw error;
    });
    return qrLoader;
  }

  function extractValues(pages, labels, key) {
    const pattern = new RegExp('(?:^|\\s)(?:' + labels + ')(?:\\s*[:#–—-]\\s*|\\s+)([^\\n]{1,140}?)' + nextField, 'gi');
    const candidates = pages.flatMap(page => [...page.text.matchAll(pattern)].map(match => ({
      value: match[1].trim().replace(/[.,;]+$/, ''),
      page: page.page
    }))).filter(candidate => candidate.value && !/^(?:completed|successfully)\b/i.test(candidate.value));
    if (key === 'serial' && !candidates.length) {
      for (const page of pages) {
        for (const match of page.text.matchAll(/\b(?:CERT|CRED)[-–][A-Z0-9]{3,}(?:[-–][A-Z0-9]+)*\b/gi)) {
          candidates.push({ value: match[0], page: page.page });
        }
      }
    }
    return candidates.filter((candidate, index) => index === candidates.findIndex(other =>
      other.value.toLowerCase() === candidate.value.toLowerCase()
    ));
  }

  const qrKeys = {
    serial: ['certificateid', 'certificatenumber', 'credentialid', 'serialnumber', 'serial'],
    holder: ['holdername', 'recipientname', 'certificateholder', 'fullname'],
    issuer: ['issuer', 'issuername', 'institution'],
    title: ['qualification', 'certificatetitle', 'credentialtitle', 'course'],
    issued: ['issuedate', 'issuedon'],
    expires: ['expirydate', 'expirationdate', 'expireson']
  };
  const normalize = value => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

  function reviewQr(code, extracted) {
    let entries = [];
    let destinationHost;
    let pathCredentialId;
    try {
      const payload = JSON.parse(code.content);
      if (payload && typeof payload === 'object' && !Array.isArray(payload)) entries = Object.entries(payload);
    } catch {
      try {
        const url = new URL(code.content);
        if (url.protocol === 'https:' && !url.username && !url.password) {
          destinationHost = url.hostname;
          entries = [...url.searchParams];
          const path = url.pathname.split('/').filter(Boolean);
          const candidate = decodeURIComponent(path.at(-1) || '');
          if (/^(verify|check|certificate|credential)s?$/i.test(path.at(-2) || '') &&
              /^[a-z0-9][a-z0-9_-]{4,79}$/i.test(candidate) && /[0-9]/.test(candidate)) {
            pathCredentialId = candidate;
          }
        }
      } catch { /* Unstructured QR contents remain visible in the report. */ }
    }

    const comparisons = Object.entries(qrKeys).flatMap(([key, aliases]) => {
      const values = [...new Set(entries.filter(([name, value]) =>
        aliases.includes(name.toLowerCase().replace(/[^a-z]/g, '')) && typeof value === 'string' && value.trim()
      ).map(([, value]) => value.trim()))];
      if (!values.length) return [];
      const printed = extracted[key];
      const status = values.length > 1 || printed.length > 1 ? 'Conflicting values' :
        !printed.length ? 'Not found on certificate' :
        normalize(values[0]) === normalize(printed[0].value) ? 'Matches certificate' : 'Mismatch';
      const label = fields.find(field => field[0] === key)[1];
      return [{ field: label, qrValues: values, printedValues: printed.map(entry => entry.value), status }];
    });
    if (pathCredentialId && !comparisons.some(item => item.field === 'Certificate ID')) {
      const printedValues = extracted.serial.map(entry => entry.value);
      comparisons.push({
        field: 'Possible credential ID from URL path',
        qrValues: [pathCredentialId],
        printedValues,
        status: printedValues.length > 1 ? 'Conflicting values' : !printedValues.length ? 'Not found on certificate' :
          normalize(pathCredentialId) === normalize(printedValues[0]) ? 'Matches certificate' : 'Review possible ID'
      });
    }
    return { ...code, destinationHost, comparisons };
  }

  function inspect(pages, codes, qrFailures, filename) {
    const extracted = Object.fromEntries(fields.map(([key, , label]) => [key, extractValues(pages, label, key)]));
    const qrCodes = codes.map(code => reviewQr(code, extracted));
    const qrNeedsReview = qrCodes.some(code => code.comparisons.some(comparison =>
      ['Mismatch', 'Conflicting values'].includes(comparison.status)
    ));
    const serials = extracted.serial;
    const checks = [
      {
        name: 'Certificate ID',
        status: serials.length > 1 ? 'Conflicting values' :
          !serials.length ? 'Missing' :
          /^[\p{L}\p{N}][\p{L}\p{N} ./_-]{2,79}$/u.test(serials[0].value) ? 'Format plausible' : 'Review format',
        detail: 'Generic format check. Issuer-specific rules and registry duplicates require an issuer connection.'
      },
      {
        name: 'QR code',
        status: codes.length ? 'Decoded' : qrFailures ? 'Scan unavailable' : 'No code found',
        detail: 'QR contents are read from the file. Destinations are never opened automatically.'
      },
      {
        name: 'Document forensics',
        status: 'Manual review required',
        detail: 'Automated checks for altered text, signatures, seals, and layouts are unavailable in this version.'
      },
      {
        name: 'Issuer record',
        status: 'Issuer verification unavailable',
        detail: 'No issuer was contacted. Field matching requires an official record.'
      },
    ];
    const conflicts = fields.filter(([key]) => extracted[key].length > 1).map(([, name]) => name);
    if (conflicts.length) checks.unshift({
      name: 'Field consistency',
      status: 'Conflicting values',
      detail: conflicts.join(', ') + ' had multiple extracted values. Review those fields against the original.'
    });
    return {
      filename,
      createdAt: new Date().toISOString(),
      status: qrNeedsReview || conflicts.length || !pages.some(page => page.text.trim()) ? 'Manual review required' : 'Issuer verification unavailable',
      pageCount: pages[0]?.pageCount || pages.length,
      fields: extracted,
      qrCodes,
      checks
    };
  }

  function download(report) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'garaa-certificate-report.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  window.GaraaCertificateReview = function CertificateReview({ h, useState, useEffect, scanFilePages, initialFile }) {
    const [report, setReport] = useState(null);
    const [pages, setPages] = useState([]);
    const [status, setStatus] = useState('');
    const [scanning, setScanning] = useState(false);
    const [originalFile, setOriginalFile] = useState(null);
    const [originalUrl, setOriginalUrl] = useState('');
    const [adjusting, setAdjusting] = useState(false);
    const [edges, setEdges] = useState({ top:0, right:0, bottom:0, left:0 });
    useEffect(() => {
      if (!originalFile || /\.pdf$/i.test(originalFile.name)) { setOriginalUrl(''); return; }
      const url = URL.createObjectURL(originalFile);
      setOriginalUrl(url);
      return () => URL.revokeObjectURL(url);
    }, [originalFile]);
    useEffect(() => { if (initialFile) void open(initialFile); }, [initialFile]);

    const card = 'rounded-2xl border border-slate-300 bg-white p-5 shadow-sm';
    const button = 'rounded-xl bg-slate-900 px-4 py-2 text-white text-sm font-semibold';

    function open(file) {
      if (!file) return;
      setOriginalFile(file);
      setAdjusting(false);
      setEdges({ top:0, right:0, bottom:0, left:0 });
      return review(file);
    }

    async function rescanCrop() {
      if (!originalFile) return;
      setScanning(true);
      try {
        const image = await createImageBitmap(originalFile);
        let blob;
        try {
          const left = Math.round(image.width * edges.left / 100);
          const top = Math.round(image.height * edges.top / 100);
          const width = image.width - left - Math.round(image.width * edges.right / 100);
          const height = image.height - top - Math.round(image.height * edges.bottom / 100);
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(image,left,top,width,height,0,0,width,height);
          blob = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',.95));
        } finally { image.close(); }
        if (!blob) throw new Error('Could not crop the photo.');
        const file = new File([blob], originalFile.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
        await review(file, true, originalFile.name);
        setAdjusting(false);
      } catch (error) {
        setStatus(error.message || 'Could not crop the photo.');
      } finally { setScanning(false); }
    }

    async function review(file, keepFrame = false, filename = file?.name) {
      if (!file) return;
      setPages([]);
      setReport(null);
      if (!/\.(pdf|png|jpe?g)$/i.test(file.name) || !file.size || file.size > 15 * 1024 * 1024) {
        setStatus('Choose a PDF, PNG or JPG file up to 15 MB.');
        return;
      }
      setStatus('Reading certificate…');
      setScanning(true);
      const codes = [];
      let qrFailures = 0;
      async function readQr(canvas, page) {
        if (codes.some(code => code.page === page)) return;
        try {
          const decode = await loadQr();
          const surface = document.createElement('canvas');
          const scale = Math.min(1, 2200 / Math.max(canvas.width, canvas.height));
          surface.width = Math.max(1, Math.round(canvas.width * scale));
          surface.height = Math.max(1, Math.round(canvas.height * scale));
          const context = surface.getContext('2d', { willReadFrequently: true });
          context.drawImage(canvas, 0, 0, surface.width, surface.height);
          const pixels = context.getImageData(0, 0, surface.width, surface.height);
          const code = decode(pixels.data, pixels.width, pixels.height);
          if (code?.data) codes.push({ page, content: code.data, destinationTrusted: false });
        } catch { qrFailures++; }
      }
      try {
        const scanPages = await scanFilePages(file, progress => {
          setStatus('Reading page ' + progress.page + ' of ' + progress.total + '…');
        }, {
          maxPages: 10,
          keepFrame,
          onPageImage: readQr,
          onCroppedImage: readQr
        });
        setPages(scanPages);
        setReport(inspect(scanPages, codes, qrFailures, filename));
        setStatus('Analysis complete.');
      } catch (error) {
        setStatus(error.message || 'The certificate could not be read.');
      } finally {
        setScanning(false);
      }
    }

    return h('section', { className: 'space-y-4 p-4 sm:p-6 text-slate-900' },
      h('div', { className: card },
        h('label', { htmlFor: 'certificate-review-file', className: 'block mb-2 font-semibold' }, 'Upload certificate'),
        h('p', { className: 'mb-3 text-sm text-slate-600' }, 'PDF, PNG or JPG up to 15 MB. PDFs can have up to 10 pages.'),
        h('input', {
          id: 'certificate-review-file',
          type: 'file',
          accept: '.pdf,.png,.jpg,.jpeg',
          disabled: scanning,
          className: 'block max-w-full text-sm',
          onChange: event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            void open(file);
          }
        }),
        h('label', { htmlFor: 'certificate-camera', className: 'mt-3 inline-block cursor-pointer ' + button }, 'Take photo'),
        h('input', {
          id: 'certificate-camera', type: 'file', accept: 'image/jpeg,image/png', capture: 'environment',
          className: 'sr-only', disabled: scanning, onChange: event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            void open(file);
          }
        }),
        originalUrl && h('div', { className: 'mt-3 flex flex-wrap gap-2' },
          h('button', { type:'button', className:button, disabled:scanning, onClick:()=>setAdjusting(!adjusting) }, adjusting ? 'Close crop editor' : 'Adjust crop'),
          h('button', { type:'button', className:button, disabled:scanning, onClick:()=>review(originalFile,true) }, 'Scan original photo')
        ),
        originalUrl && adjusting && h('div', { className:'mt-4 space-y-3' },
          h('p', { className:'text-sm' }, 'Keep all certificate text and the QR code inside the box.'),
          h('div', { style:{ position:'relative', display:'inline-block', maxWidth:'100%', verticalAlign:'top' } },
            h('img', { src: originalUrl, alt:'Original certificate to crop', style:{ display:'block', maxWidth:'100%', maxHeight:'420px' } }),
            h('div', { 'aria-hidden':true, style:{
              position:'absolute', pointerEvents:'none', border:'2px solid #22d3ee', boxShadow:'0 0 0 100vmax #0005', clipPath:'inset(0)',
              top:edges.top+'%', right:edges.right+'%', bottom:edges.bottom+'%', left:edges.left+'%'
            } })
          ),
          h('div', { className:'grid grid-cols-2 gap-2' }, Object.entries(edges).map(([edge,value])=>
            h('label', { key:edge, className:'text-sm capitalize' }, edge + ' edge',
              h('input', { className:'block w-full', type:'range', min:0, max:40, value, disabled:scanning,
                onChange:event=>setEdges({...edges,[edge]:Number(event.target.value)}) })
            )
          )),
          h('button', { type:'button', className:button, disabled:scanning, onClick:rescanCrop }, 'Scan selected crop')
        ),
        h('p', { role: 'status', className: 'mt-3 text-sm text-slate-700' }, status)
      ),
      report && h('div', { className: card },
        h('h2', { className: 'text-xl font-bold' }, 'Certificate Intelligence Report'),
        h('p', { className: 'mt-1 break-all text-sm text-slate-600' }, report.filename + ' · ' + report.pageCount + ' page(s)'),
        h('p', { className: 'mt-2 font-semibold' }, report.status),
        h('dl', { className: 'mt-4 grid gap-3 sm:grid-cols-2' }, fields.map(([key, label]) =>
          h('div', { key }, h('dt', { className: 'text-sm font-semibold' }, label),
            h('dd', { className: 'text-sm break-words' }, report.fields[key].map(entry =>
              entry.value + ' (page ' + entry.page + ')'
            ).join(' / ') || 'Not extracted'))
        )),
        h('ul', { className: 'my-4 space-y-3' }, report.checks.map(check =>
          h('li', { key: check.name, className: 'border-t border-slate-200 pt-2' },
            h('p', { className: 'font-semibold' }, check.name + ' · ' + check.status),
            h('p', { className: 'text-sm text-slate-600' }, check.detail))
        )),
        report.qrCodes.length > 0 && h('ul', { className: 'mb-4 space-y-2' }, report.qrCodes.map(code =>
          h('li', { key: code.page, className: 'break-all text-sm' },
            h('p', null, 'Page ' + code.page + ' QR: ' + code.content),
            code.destinationHost && h('p', null, 'Destination: ' + code.destinationHost + ' · Issuer unverified'),
            !code.comparisons.length && h('p', null, 'No credential fields found in the QR.'),
            ...code.comparisons.map(result => h('p', { key: result.field },
              result.field + ' · ' + result.status + ' · QR: ' + result.qrValues.join(' / ') +
              ' · Certificate: ' + (result.printedValues.join(' / ') || 'Not extracted')
            ))
          )
        )),
        h('button', { type: 'button', className: button, onClick: () => download(report) }, 'Download report'),
        h('div', { className: 'mt-4 grid gap-4 sm:grid-cols-2' }, pages.map(page =>
          h('img', { key: page.page, src: page.previewUrl, loading: 'lazy', className: 'max-h-96 max-w-full rounded-xl border border-slate-200 object-contain',
            alt: 'Certificate preview, page ' + page.page })
        ))
      )
    );
  };
})();
