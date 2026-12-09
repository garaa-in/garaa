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
    ['periodStart', 'Internship start', 'internship start date|internship start'],
    ['periodEnd', 'Internship end', 'internship end date|internship end'],
    ['footerDate', 'Printed footer date', 'printed footer date'],
    ['issuerDivision', 'Issuer parent company', 'issuer parent company|parent company'],
    ['signatoryRole', 'Signatory role', 'signatory role'],
    ['signatory', 'Signatory', 'signed by|signatory|authori[sz]ed signatory'],
  ];
  const allLabels = fields.map(field => field[2]).join('|') + '|completed an? internship|has successfully completed|completed the|successfully completed';
  const nextField = '(?=\\s+(?:' + allLabels + ')(?:\\s*[:#–—-]|\\s+)|\\n|$)';
  let qrLoader;

  const nptelRoll = /\bRoll\s+No\.?\s*:?\s*(NPTEL[A-Z0-9]{10,40})\b/i;

  window.GaraaLooksLikeCertificate = text => {
    const words = (text || '').replace(/\s+/g, ' ');
    if (/\b(?:OF INTERNSHIP|COMPLETED AN? INTERNSHIP|OF TRAINING)\b/i.test(words) && /\b(?:INTERNSHIP|TRAINING)\b/i.test(words)) return true;
    if (nptelRoll.test(words)) return true;
    if (/\bCERTIFICAT[E3]\b/i.test(words) && /\b(?:INTERNSHIP|CREDENTIAL\s+ID|CERTIFICATE\s+(?:NO|ID)|(?:CERT|CRED)-[A-Z0-9]{4,})\b/i.test(words)) return true;
    if (/\b(?:CS50\s+(?:Certificate|congratulates)|NPTEL\s+ONLINE\s+CERTIFICATION)\b/i.test(words)) return true;
    if (/\b(?:birth|death|school leaving|transfer) certificate\b/i.test(words)) return false;
    return /\bcertificate\s+of\s+(?:internship|completion|achievement|participation|training|appreciation|employment)\b/i.test(words) ||
      /\b(?:internship|training|completion|professional|course) certificate\b/i.test(words) ||
      (/\bcertificate\b/i.test(words) && /\b(?:presented to|awarded to|successfully completed)\b/i.test(words)) ||
      (/\b(?:presented to|awarded to)\b/i.test(words) &&
       /\bcompleted an? internship\b/i.test(words));
  };

  window.GaraaCheckCertificatePage = async (page, recognize) => {
    const codes = [];
    let qrFailures = 0;
    let details;
    if (page.previewUrl) {
      try {
        const decoder = await loadQr();
        const image = new Image();
        image.src = page.previewUrl;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d', {willReadFrequently:true});
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = decoder(pixels.data, pixels.width, pixels.height);
        if (code?.data) codes.push({page:page.page, content:code.data, destinationTrusted:false});
        const supportedQr = codes.some(entry => reviewQr(entry, Object.fromEntries(fields.map(([key])=>[key,[]]))).issuerLookup || cs50Ids(entry.content).length || nptelIds(entry.content).length);
        if (!supportedQr && !window.GaraaLooksLikeCertificate(page.text)) return null;
        if (recognize && (supportedQr || /\binternship\b|\btraining\b/i.test(page.text))) {
          const lines=(page.wordLines||[]).filter(line=>line.length).map(line=>({
            text:line.map(word=>word.text).join(' '),
            bbox:{
              x0:Math.min(...line.map(word=>word.x0))*canvas.width,
              x1:Math.max(...line.map(word=>word.x1))*canvas.width,
              y0:Math.min(...line.map(word=>word.y0))*canvas.height,
              y1:Math.max(...line.map(word=>word.y1))*canvas.height
            }
          }));
          const qrFrame=code?.location?{
            canvas,credentialId:code.data.match(/\b(?:CERT|CRED)-[A-Z0-9-]+\b/i)?.[0],
            points:Object.fromEntries(Object.entries(code.location).map(([key,p])=>[key,{x:p.x/canvas.width,y:p.y/canvas.height}]))
          }:null;
          details=await supplementImage({result:{text:page.text,lines},source:canvas,width:canvas.width,height:canvas.height},recognize,qrFrame);
        }
      } catch { qrFailures++; }
    }
    if (!codes.length && !window.GaraaLooksLikeCertificate(page.text)) return null;
    const report = inspect([{...page,details:{...page.details,...details}}], codes, qrFailures, page.fileName);
    await checkIssuer(report);
    const issuer = report.checks.find(check => check.name === 'Issuer record');
    const qrMismatch = report.qrCodes.some(code => code.comparisons.some(item => item.status === 'Mismatch'));
    const issuerMatched = report.status === 'Issuer record matched';
    const mismatch = report.status === 'Credential mismatch' || qrMismatch;
    const qrReason = qrMismatch
      ? report.qrCodes.flatMap(code => code.comparisons.filter(item => item.status === 'Mismatch').map(item =>
          `${item.field}: QR shows "${item.qrValues.join(' / ') || 'none'}" vs printed "${item.printedValues.join(' / ') || 'not extracted'}"`
        )).join('; ')
      : '';
    const reason = mismatch
      ? (report.status === 'Credential mismatch' ? (issuer?.detail || qrReason || 'Scanned fields conflict with the official issuer record.') : (qrReason || 'The QR payload and printed certificate disagree.'))
      : issuerMatched
        ? (issuer?.detail || 'All checked certificate fields and the official issuer record match.')
        : (issuer?.detail || report.checks.find(c => c.status !== 'Format plausible')?.detail || 'No issuer confirmation was available for automatic verification.');
    const extractedFields = fields.map(([key, label]) => ({
      key,
      label,
      values: (report.fields[key] || []).map(item => item.value)
    })).filter((entry, idx) => entry.values.length > 0 || idx < 4);
    const holderNames = report.fields.holder.map(item => item.value);
    const issuerHolder = report.issuerEvidence?.holder;
    return {
      verdict: mismatch ? 'MISMATCH' : issuerMatched ? 'MATCH' : 'UNVERIFIED',
      status: mismatch ? 'FAILED' : issuerMatched ? 'VERIFIED' : 'NEEDS_REVIEW',
      reason,
      credentialType: report.credentialType || 'Certificate',
      filename: report.filename || page.fileName || '',
      extractedFields,
      issuerRecord: report.issuerEvidence ? {
        ...report.issuerEvidence,
        holderMismatch: Boolean(issuerHolder && holderNames.length && normalize(holderNames[0]) !== normalize(issuerHolder))
      } : null,
      checks: report.checks,
      qrSummary: report.qrCodes.map(code => ({
        page: code.page,
        content: code.content,
        destinationHost: code.destinationHost,
        issuerLookup: code.issuerLookup,
        comparisons: code.comparisons
      })),
      details: [
        ...report.fields.holder.map(field => 'Printed holder: ' + field.value),
        ...report.fields.serial.map(field => 'Credential ID: ' + field.value),
        ...report.fields.issuer.map(field => 'Issuer: ' + field.value),
        ...report.fields.title.map(field => 'Qualification: ' + field.value),
        issuer?.detail,
        qrMismatch ? ('QR conflict: ' + (qrReason || 'The QR and printed certificate disagree.')) : null
      ].filter(Boolean),
      source: report.issuerEvidence?.source
    };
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

  const numericDate = /\b[0-3]?\d[/.\-][01]?\d[/.\-](?:19|20)\d{2}\b/;
  const looksLikeName = value => /^[\p{L}][\p{L} .’'-]{2,79}$/u.test(value) && /\s/u.test(value) &&
    !/\b(?:certificate|internship|completed|presented|recognition|course)\b/i.test(value);

  function certificateProse(text) {
    const words = text.replace(/\s+/g, ' ');
    const found = {};
    const title = words.match(/\bcompleted an? internship in\s+(.{2,80}?)\s+(?:with\b|at\b|from\b)/i);
    if (title) found.title = title[1].trim();
    const issuer = words.match(/\b(?:outstanding performance|completed an? internship.{0,120}?)\s+at\s+(.{2,110}?)(?:\s*\(\s*a division of\s+(.{2,140}?)\)|(?=\s+from\b))/i);
    if (issuer) {
      found.issuer = issuer[1].trim();
      if (issuer[2]) found.issuerDivision = issuer[2].trim();
    }
    const dates = new RegExp('\\bfrom\\s+(' + numericDate.source + ')\\s+to\\s+(' + numericDate.source + ')', 'i').exec(words);
    if (dates && /\binternship\b/i.test(words)) {
      found.periodStart = dates[1];
      found.periodEnd = dates[2];
    }
    const role = words.match(/\b(?:founder\s*(?:&|and)\s*ceo|chief executive officer)\b/i);
    if (role) found.signatoryRole = role[0].replace(/\bceo\b/i,'CEO').replace(/^founder/i,'Founder');
    return found;
  }

  function region(source, box, width, height, removeUnderline) {
    const x = Math.max(0, Math.round(box.x0 * source.width / width));
    const y = Math.max(0, Math.round(box.y0 * source.height / height));
    const right = Math.min(source.width, Math.round(box.x1 * source.width / width));
    const bottom = Math.min(source.height, Math.round(box.y1 * source.height / height));
    if (right - x < 16 || bottom - y < 12) return null;
    const canvas = document.createElement('canvas');
    const scale = Math.min(2, 1500 / (right - x));
    canvas.width = Math.round((right - x) * scale) + 20;
    canvas.height = Math.round((bottom - y) * scale) + 20;
    const context = canvas.getContext('2d', {willReadFrequently:removeUnderline});
    context.fillStyle = '#fff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(source,x,y,right-x,bottom-y,10,10,canvas.width-20,canvas.height-20);
    if (removeUnderline) {
      const image = context.getImageData(0,0,canvas.width,canvas.height);
      for (let row = 10; row < canvas.height - 10; row++) {
        let dark = 0;
        for (let col = 10; col < canvas.width - 10; col += 2) {
          const index = (row * canvas.width + col) * 4;
          if (image.data[index] + image.data[index+1] + image.data[index+2] < 330) dark++;
        }
        if (dark > (canvas.width - 20) * .32) context.fillRect(0,row,canvas.width,1);
      }
    }
    return canvas;
  }

  async function supplementImage({result,width,height,source}, recognize, qrFrame) {
    const details = {};
    const lines = (result?.lines || []).filter(line => line.bbox && line.text?.trim());
    const intro = lines.find(line => /\b(?:presented to|awarded to|certifies that)\s*[:.-]?\s*$/i.test(line.text.trim()));
    const prose = intro && lines.find(line => line.bbox.y0 > intro.bbox.y1 &&
      /\b(?:completed|participated|has successfully|has completed)\b/i.test(line.text));
    if (source && intro && prose && prose.bbox.y0-intro.bbox.y1 > height * .025) {
      const box = {
        x0: Math.min(intro.bbox.x0,prose.bbox.x0)-width*.018,
        x1: Math.max(intro.bbox.x1,prose.bbox.x1)+width*.02,
        y0: intro.bbox.y1+height*.008,
        y1: prose.bbox.y0-height*.015
      };
      const target = region(source,box,width,height,true);
      if (target) {
        const read = await recognize(target);
        const holder = (read?.text || '').split(/\r?\n/).map(line => line.trim().replace(/^[^\p{L}]+|[^\p{L}.'’-]+$/gu,'')).find(looksLikeName);
        if (holder) details.holder = holder;
      }
    }
    if (qrFrame) {
      const { canvas, points } = qrFrame;
      const bottom = Math.max(points.bottomLeftCorner.y,points.bottomRightCorner.y);
      const left = Math.min(points.topLeftCorner.x,points.bottomLeftCorner.x);
      const right = Math.max(points.topRightCorner.x,points.bottomRightCorner.x);
      const footer = region(canvas, {
        x0:left-.045, x1:right+.035, y0:bottom+.008, y1:Math.min(.99,bottom+.085)
      },1,1,false);
      if (footer) {
        const read = await recognize(footer);
        const date = (read?.text || '').match(numericDate);
        if (date) details.footerDate = date[0];
      }
      const qrId = qrFrame.credentialId;
      const printedIds = (result?.text || '').match(/\b(?:CERT|CRED)[-–][A-Z0-9]{3,}(?:[-–][A-Z0-9]+)*\b/gi) || [];
      if (!printedIds.length || (qrId && !printedIds.some(value => normalize(value) === normalize(qrId)))) {
        const serialRegion = region(canvas, {
          x0:left-.17, x1:right+.05, y0:bottom+.048, y1:Math.min(.995,bottom+.14)
        },1,1,false);
        if (serialRegion) {
          const lookup = await recognize(serialRegion);
          const serial = (lookup?.text || '').match(/\b(?:CERT|CRED)\s*[-–]\s*[A-Z0-9]{3,}(?:\s*[-–]\s*[A-Z0-9]+)*\b/i);
          if (serial) details.serial = serial[0].replace(/\s+/g,'').replace(/–/g,'-');
        }
      }
    }
    return details;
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
    let issuerLookup;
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
            if (['creadefy.com','www.creadefy.com'].includes(url.hostname) &&
                !url.port && /^\/verify\/[a-z0-9_-]+\/?$/i.test(url.pathname)) {
              issuerLookup = 'https://www.creadefy.com/verify/' + encodeURIComponent(candidate);
            }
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
    return { ...code, destinationHost, comparisons, issuerLookup };
  }

  function cs50Holder(text) {
    const match=text.replace(/\s+/g,' ').match(/\bCS50\s+congratulates\s+(.{3,100}?)\s+on completion\b/i);
    return match?.[1].split(/\bAwarded from\b/i)[0].trim();
  }

  function cs50Ids(text) {
    return [...text.matchAll(/https:\/\/cs50\.harvard\.edu\/certificates\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})(?![a-f0-9-])/gi)]
      .map(match=>match[1].toLowerCase());
  }

  function nptelIds(text) {
    return [...text.matchAll(/https:\/\/(?:beta\.)?nptel\.ac\.in\/verify\/(NOC-(?:[A-Z0-9]{4}-){2}[A-Z0-9]{5})(?![A-Z0-9-])/gi)]
      .map(match=>match[1].toUpperCase());
  }

  function nptelFields(text) {
    const words=text.replace(/\s+/g,' ');
    const printed=text.trim().match(/^([\p{L} .’'-]{3,100}?) {2,}(.{3,120}?) {2,}([0-9]+(?:\.[0-9]+)?)\s*%/u);
    return {
      holder:words.match(/awarded to\s+(.{3,100}?)\s+for successfully completing/i)?.[1]?.trim() || printed?.[1]?.trim(),
      course:words.match(/completing the course\s+(.{3,120}?)\s+with a consolidated score/i)?.[1]?.trim() || printed?.[2]?.trim(),
      score:words.match(/consolidated score of\s+([0-9]+(?:\.[0-9]+)?)\s*%/i)?.[1] || printed?.[3],
      roll:words.match(nptelRoll)?.[1]?.toUpperCase()
    };
  }

  function inspect(pages, codes, qrFailures, filename) {
    const pageDetails = pages.map(page => ({ page:page.page, details:{...certificateProse(page.text), ...page.details} }));
    const extracted = Object.fromEntries(fields.map(([key, , label]) => {
      const details = pageDetails.filter(item => item.details[key]).map(item => ({ page:item.page,value:item.details[key] }));
      const values = details.length ? details : extractValues(pages,label,key);
      return [key,values.filter((entry,index) => index === values.findIndex(other => normalize(other.value) === normalize(entry.value)))];
    }));
    const qrCodes = codes.map(code => reviewQr(code, extracted));
    const issuerLinks = pages.flatMap(page=>[
      ...(page.links||[]), ...page.text.matchAll(/https:\/\/(?:www\.)?creadefy\.com\/verify\/[A-Z0-9-]+/gi)
    ]).map(item=>typeof item==="string"?item:item[0]);
    const creadefyLinks = [...new Set(issuerLinks.map(link=>{
      try {
        const url=new URL(link);
        if(url.protocol==="https:"&&["creadefy.com","www.creadefy.com"].includes(url.hostname)&&/^\/verify\/[A-Z0-9-]+\/?$/i.test(url.pathname)){
          return url.pathname.split("/").filter(Boolean).at(-1);
        }
      } catch {}
      return null;
    }).filter(Boolean))];
    const qrNeedsReview = qrCodes.some(code => code.comparisons.some(comparison =>
      ['Mismatch', 'Conflicting values'].includes(comparison.status)
    ));
    const cs50 = pages.flatMap(page => {
      const ids = [...new Set(cs50Ids([page.text,...(page.links || [])].join(' ')))];
      if (!ids.length && cs50Holder(page.text)) ids.push(...new Set(codes.filter(code=>code.page===page.page).flatMap(code=>cs50Ids(code.content))));
      return ids.map(id=>({id,page:page.page,holder:cs50Holder(page.text)}));
    });
    if (cs50.length) {
      extracted.serial = cs50.map(item=>({value:item.id,page:item.page})).filter((entry,index,all)=>all.findIndex(other=>other.value===entry.value)===index);
      const holders=cs50.filter(item=>item.holder);
      if(holders.length)extracted.holder=holders.map(item=>({value:item.holder,page:item.page})).filter((entry,index,all)=>all.findIndex(other=>normalize(other.value)===normalize(entry.value))===index);
    }
    const nptel = pages.filter(page=>nptelRoll.test(page.text)||/\bNPTEL\s+ONLINE\s+CERTIFICATION\b/i.test(page.text.replace(/\s+/g,' ')));
    const nptelPage = nptel.length===1 ? nptel[0] : null;
    const nptelMeta = nptelPage ? nptelFields(nptelPage.text) : null;
    if(nptelMeta){
      if(nptelMeta.holder) extracted.holder=[{value:nptelMeta.holder,page:nptelPage.page}];
      if(nptelMeta.course) extracted.title=[{value:nptelMeta.course,page:nptelPage.page}];
      if(nptelMeta.roll) extracted.serial=[{value:nptelMeta.roll,page:nptelPage.page}];
      extracted.issuer=[{value:'NPTEL',page:nptelPage.page}];
    }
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
      nptel: nptelMeta ? {
        ...nptelMeta, ids:[...new Set([...codes.flatMap(code=>nptelIds(code.content)),...nptelIds((nptelPage.links||[]).join(' '))])]
      } : undefined,
      cs50: cs50.length ? { ids:[...new Set(cs50.map(item=>item.id))], qrIds:[...new Set(codes.flatMap(code=>cs50Ids(code.content)))] } : undefined,
      credentialType: pages.some(page => /\b(?:certificate\s+of\s+)?internship\b/i.test(page.text)) ? 'Certificate of Internship' : 'Certificate',
      createdAt: new Date().toISOString(),
      status: qrNeedsReview || conflicts.length || !pages.some(page => page.text.trim()) ? 'Manual review required' : 'Issuer verification unavailable',
      pageCount: pages[0]?.pageCount || pages.length,
      fields: extracted,
      qrCodes,
      creadefyLinks,
      checks
    };
  }

  async function checkCs50(report) {
    const check=report.checks.find(item=>item.name==='Issuer record');
    const {ids,qrIds}=report.cs50;
    if(ids.length!==1 || qrIds.some(id=>id!==ids[0])){
      report.status='Credential mismatch';
      check.status='Credential mismatch';
      check.detail='The CS50 credential IDs on the document or QR disagree.';
      return;
    }
    if(report.fields.holder.length!==1){
      report.status='Manual review required';
      check.detail='The uploaded CS50 holder name could not be read reliably.';
      return;
    }
    try {
      const id=ids[0];
      const reply=await fetch(issuerLookupUrl('cs50',id),{signal:AbortSignal.timeout(12000)});
      if(!reply.ok || !window.pdfjsLib) return;
      const official=await window.pdfjsLib.getDocument({data:await reply.arrayBuffer(),isEvalSupported:false}).promise;
      let text;
      try {
        const page=await official.getPage(1);
        text=(await page.getTextContent()).items.map(item=>item.str).join(' ');
      } finally { await official.destroy(); }
      const holder=cs50Holder(text);
      if(!holder || !cs50Ids(text).includes(id)) return;
      report.issuerEvidence={source:'https://cs50.harvard.edu/certificates/'+id,checkedAt:new Date().toISOString(),holder,id,issuer:'Harvard CS50',status:'Issued'};
      const scanned=report.fields.holder[0].value;
      if(normalize(scanned)!==normalize(holder)){
        report.status='Credential mismatch';
        check.status='Credential mismatch';
        check.detail='This credential ID belongs to '+holder+'. The uploaded PDF names '+scanned+'.';
      }else{
        if(report.status!=='Manual review required')report.status='Issuer record matched';
        check.status='Issuer record matched';
        check.detail='The holder and credential ID match the official Harvard CS50 PDF.';
      }
    }catch{ /* Keep issuer status unavailable when the official record cannot be read safely. */ }
  }

  function issuerLookupUrl(issuer,id) {
    const query = new URLSearchParams({issuer,id});
    const local = ['localhost','127.0.0.1'].includes(location.hostname);
    return local ? '/preview-api/'+issuer+'?'+query : '/api/issuer-check?'+query;
  }

  async function checkNptel(report) {
    const check=report.checks.find(item=>item.name==='Issuer record');
    const {ids,holder,course,score}=report.nptel;
    if (ids.length>1) {
      report.status='Credential mismatch';
      check.status='Credential mismatch';
      check.detail='Different NPTEL verification codes were found on the same certificate.';
      return;
    }
    if (!ids.length || !holder || !course || !score) {
      check.detail='The NPTEL verification code, holder, course and score are required to compare the record.';
      return;
    }
    try {
      const response=await fetch(issuerLookupUrl('nptel',ids[0]),{cache:'no-store',signal:AbortSignal.timeout(11000)});
      const {record}=await response.json();
      if(!response.ok || !record || record.id!==ids[0] || record.status!=='LIVE' || !record.holder || !record.course || !record.score) return;
      report.issuerEvidence={source:record.url,checkedAt:new Date().toISOString(),status:record.status,holder:record.holder,id:record.id,issuer:'NPTEL',course:record.course,score:record.score};
      const mismatch=[['holder',holder],['course',course],['score',score]].filter(([key,value])=>
        key==='score' ? Number(value)!==Number(record[key]) : normalize(value)!==normalize(record[key]));
      if(mismatch.length){
        report.status='Credential mismatch';
        check.status='Credential mismatch';
        check.detail=mismatch.map(([key,value])=>'NPTEL '+key+': '+record[key]+' · Uploaded: '+value).join('. ');
      }else{
        if(report.status!=='Manual review required')report.status='Issuer record matched';
        check.status='Issuer record matched';
        check.detail='Holder, course and final score match the live NPTEL record. Verification code: '+record.id+'.';
      }
    }catch{ /* Keep the default unavailable status when the record cannot be compared. */ }
  }

  async function checkIssuer(report) {
    if (!['https:','http:'].includes(location.protocol)) return;
    if(report.nptel) return checkNptel(report);
    if(report.cs50) return checkCs50(report);
    const code = report.qrCodes.find(item => item.issuerLookup);
    const linkedIds=report.creadefyLinks||[];
    if (!code && linkedIds.length!==1) return;
    const credentialId = code ? new URL(code.issuerLookup).pathname.split('/').at(-1) : linkedIds[0];
    const check = report.checks.find(item => item.name === 'Issuer record');
    const printedIds = report.fields.serial;
    const holders = report.fields.holder;
    if (printedIds.length !== 1 || holders.length !== 1) {
      report.status = 'Manual review required';
      check.detail = 'Read one printed credential ID and one holder name before confirming this record.';
      return;
    }
    if (normalize(printedIds[0].value) !== normalize(credentialId)) {
      report.status = 'Credential mismatch';
      check.status = 'Credential mismatch';
      check.detail = 'The printed credential ID differs from the ID in the Creadefy verification link.';
      return;
    }
    try {
      const response = await fetch(issuerLookupUrl('creadefy',credentialId), {
        signal: AbortSignal.timeout(11000), cache:'no-store'
      });
      const {record} = await response.json();
      if (!response.ok || !record || record.id !== credentialId || typeof record.holder !== 'string') return;
      report.issuerEvidence = { source:record.url, checkedAt:new Date().toISOString(), holder:record.holder, id:credentialId, issuer:'Creadefy', status:record.status };
      if (record.status !== 'ISSUED') {
        report.status = 'Manual review required';
        check.status = 'Issuer record requires review';
        check.detail = 'Creadefy record status: ' + record.status + '.';
      } else if (normalize(holders[0].value) !== normalize(record.holder)) {
        report.status = 'Credential mismatch';
        check.status = 'Credential mismatch';
        check.detail = 'Creadefy lists this credential ID for ' + record.holder + '. The scanned name is ' + holders[0].value + '.';
      } else {
        const conflictingQr = report.status === 'Manual review required';
        if (!conflictingQr) report.status = 'Issuer record matched';
        check.status = 'Issuer record matched';
        check.detail = 'Creadefy lists ' + record.holder + ' for this credential ID. The printed ID and holder match its issued record.';
      }
    } catch { /* Unavailable issuer records retain the default status. */ }
  }

  let database;
  const decisions = ['Needs review', 'Clearer copy requested', 'Accepted by reviewer', 'Rejected by reviewer'];
  const emptyReview = () => ({ decision: decisions[0], reviewer: '', notes: '', corrections: {} });

  function openInbox() {
    database ||= new Promise((resolve, reject) => {
      const request = indexedDB.open('garaa-certificate-inbox', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('cases', { keyPath: 'id' });
        request.result.createObjectStore('summaries', { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch(error => { database = undefined; throw error; });
    return database;
  }

  async function inbox(action, value) {
    const db = await openInbox();
    const writes = action === 'save' || action === 'delete';
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['cases', 'summaries'], writes ? 'readwrite' : 'readonly');
      const cases = transaction.objectStore('cases');
      const summaries = transaction.objectStore('summaries');
      let request;
      if (action === 'list') request = summaries.getAll();
      if (action === 'read') request = cases.get(value);
      if (action === 'save') {
        cases.put(value);
        summaries.put({
          id: value.id, filename: value.report.filename,
          decision: value.review.decision, updatedAt: value.updatedAt
        });
      }
      if (action === 'delete') {
        cases.delete(value);
        summaries.delete(value);
      }
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  }

  function downloadFile(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function download(report) {
    downloadFile(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }), 'garaa-certificate-report.json');
  }

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[character]);

  function shareReport(report, review, caseId) {
    const e = escapeHtml;
    const rows = fields.map(([key, label]) => `<tr><th scope="row">${e(label)}</th><td>${
      e(report.fields[key].map(item => item.value + ' (page ' + item.page + ')').join(' / ') || 'Not extracted')
    }</td><td>${e(review.corrections[key] || '—')}</td></tr>`).join('');
    const checks = report.checks.map(item => `<li><strong>${e(item.name)} · ${e(item.status)}</strong><br>${e(item.detail)}</li>`).join('');
    const destinations = report.qrCodes.map(code => `<li>Page ${e(code.page)} · ${e(code.destinationHost || 'No HTTPS destination')}<br>${e(code.content)}</li>`).join('');
    const comparisons = report.qrCodes.flatMap(code => code.comparisons.map(item =>
      `<li>Page ${e(code.page)} · ${e(item.field)} · ${e(item.status)}<br>QR: ${e(item.qrValues.join(' / '))} · Certificate: ${e(item.printedValues.join(' / ') || 'Not extracted')}</li>`
    )).join('');
    const issuerText = report.issuerEvidence
      ? 'Issuer record checked at ' + e(report.issuerEvidence.checkedAt) + '. Source: ' + e(report.issuerEvidence.source)
      : 'No issuer confirmation was obtained.';
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Garaa certificate evidence report</title><style>
body{font:16px/1.5 system-ui,sans-serif;color:#122038;margin:32px auto;padding:0 18px;max-width:850px;overflow-wrap:anywhere}
table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #bac6d5;padding:8px;text-align:left;vertical-align:top}li{margin-bottom:10px}
@media print{body{margin:0}tr,li{break-inside:avoid}}
</style><main><h1>Garaa certificate evidence report</h1>
<p><strong>Document</strong> ${e(report.filename)} · ${e(report.pageCount)} page(s)<br><strong>Credential type</strong> ${e(report.credentialType || 'Certificate')}<br><strong>Case</strong> ${e(caseId || 'Unsaved')}<br>
<strong>Scanned</strong> ${e(report.createdAt)} · <strong>Exported</strong> ${e(new Date().toISOString())}</p>
<h2>Review outcome</h2><p><strong>Evidence status</strong> ${e(report.status)}<br><strong>Reviewer decision</strong> ${e(review.decision)}
${review.reviewer ? '<br><strong>Reviewer</strong> ' + e(review.reviewer) : ''}</p>
<p>Reviewer decisions and corrections reflect a human review. ${issuerText}</p>
${review.notes ? '<p><strong>Review notes</strong></p><p style="white-space:pre-wrap">' + e(review.notes) + '</p>' : ''}
<h2>Certificate fields</h2><table><thead><tr><th>Field</th><th>Scan evidence</th><th>Reviewer correction</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Checks performed</h2><ul>${checks}</ul>
${destinations ? '<h2>Decoded QR evidence</h2><p>QR links are shown as evidence. The issuer check is reported above.</p><ul>' + destinations + '</ul>' : ''}
${comparisons ? '<h2>QR comparisons</h2><ul>' + comparisons + '</ul>' : ''}
</main></html>`;
    downloadFile(new Blob([html], { type: 'text/html' }), 'garaa-certificate-evidence.html');
  }

  window.GaraaCertificateReview = function CertificateReview({ h, useState, useEffect, scanFilePages, initialFile, compact = false }) {
    const [report, setReport] = useState(null);
    const [scanResults, setScanResults] = useState([]);
    const [cases, setCases] = useState([]);
    const [activeId, setActiveId] = useState(null);
    const [reviewer, setReviewer] = useState(emptyReview);
    const [inboxStatus, setInboxStatus] = useState('');
    const [inboxBusy, setInboxBusy] = useState(false);

    const [pages, setPages] = useState([]);
    const [status, setStatus] = useState('');
    const [scanning, setScanning] = useState(false);
    const [batchRunning, setBatchRunning] = useState(false);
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
    useEffect(() => {
      setScanResults([]);
      if (Array.isArray(initialFile)) void openBatch(initialFile);
      else if (initialFile) void open(initialFile);
    }, [initialFile]);
    useEffect(() => { void refreshInbox(); }, []);

    async function refreshInbox() {
      try {
        const items = await inbox('list');
        setCases(items.sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)));
      } catch { setInboxStatus('Review inbox storage is unavailable in this browser. You can still export evidence.'); }
    }

    async function saveCase(id, file, nextReport, nextPages, nextReview, batch) {
      setInboxBusy(true);
      try {
        const record = {
          id, file, report:nextReport, review:nextReview, updatedAt:new Date().toISOString(),
          pages:nextPages.map(({ page, previewUrl }) => ({page, previewUrl:previewUrl?.startsWith('data:') ? previewUrl : undefined}))
        };
        await inbox('save', record);
        setActiveId(id);
        setInboxStatus('Case saved on this device.');
        if (!batch) await refreshInbox();
      } catch { setInboxStatus('Could not save this case. Download the evidence report to keep a copy.'); }
      finally { setInboxBusy(false); }
    }

    async function openCase(id) {
      setInboxBusy(true);
      try {
        const record = await inbox('read', id);
        if (!record) throw new Error('Case not found.');
        setActiveId(record.id);
        setOriginalFile(record.file);
        setPages(record.pages);
        setReport(record.report);
        setReviewer(record.review);
        setAdjusting(false);
        setEdges({top:0,right:0,bottom:0,left:0});
        setStatus('');
        setInboxStatus('Case opened.');
      } catch { setInboxStatus('Could not open this case.'); }
      finally { setInboxBusy(false); }
    }

    async function removeCase() {
      if (!activeId || !confirm('Remove this case and its original file from this browser?')) return;
      setInboxBusy(true);
      try {
        await inbox('delete', activeId);
        setActiveId(null);
        setOriginalFile(null);
        setReport(null);
        setPages([]);
        setAdjusting(false);
        setReviewer(emptyReview());
        setStatus('');
        setInboxStatus('Case removed from this device.');
        await refreshInbox();
      } catch { setInboxStatus('Could not remove this case.'); }
      finally { setInboxBusy(false); }
    }


    const card = 'rounded-2xl border border-slate-300 bg-white p-5 shadow-sm';
    const button = 'rounded-xl bg-slate-900 px-4 py-2 text-white text-sm font-semibold';

    async function openBatch(files) {
      if (files.length < 2) return open(files[0]);
      setBatchRunning(true);
      let analyzed = 0;
      try {
        for (const file of files) {
          if (await open(file, false, true)) analyzed++;
        }
      } finally {
        setBatchRunning(false);
        await refreshInbox();
        setStatus(analyzed + ' of ' + files.length + ' files analyzed.');
      }
    }

    function open(file, replace = false, batch = false) {
      if (!file) return;
      if (!/\.(pdf|png|jpe?g)$/i.test(file.name) || !file.size || file.size > 15 * 1024 * 1024) {
        setStatus('Choose a PDF, PNG or JPG file up to 15 MB.');
        return;
      }
      setOriginalFile(file);
      setAdjusting(false);
      setEdges({ top:0, right:0, bottom:0, left:0 });
      const id = replace ? activeId : crypto.randomUUID();
      const nextReview = replace ? { ...reviewer, decision:decisions[0], corrections:{} } : emptyReview();
      setActiveId(id);
      setReviewer(nextReview);
      return review(file, false, file.name, { id, original:file, review:nextReview, batch });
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

    async function review(file, keepFrame = false, filename = file?.name, current = { id:activeId, original:originalFile, review:reviewer }) {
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
      let qrFrame;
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
          let code = decode(pixels.data, pixels.width, pixels.height);
          if (!code) {
            const footer = document.createElement('canvas');
            footer.width=surface.width; footer.height=Math.ceil(surface.height*.22);
            const ctx=footer.getContext('2d',{willReadFrequently:true});
            ctx.drawImage(surface,0,surface.height-footer.height,footer.width,footer.height,0,0,footer.width,footer.height);
            const band=ctx.getImageData(0,0,footer.width,footer.height);
            const lower=decode(band.data,band.width,band.height);
            if(lower) code={...lower,location:Object.fromEntries(Object.entries(lower.location).map(([key,point])=>
              [key,{x:point.x,y:point.y+surface.height-footer.height}]))};
          }
          if (code?.data) {
            codes.push({ page, content: code.data, destinationTrusted: false });
            if (page === 1) qrFrame = { canvas, credentialId: code.data.match(/\b(?:CERT|CRED)-[A-Z0-9]{3,}(?:-[A-Z0-9]+)*\b/i)?.[0], points:Object.fromEntries(Object.entries(code.location).map(([key,point]) =>
              [key,{x:point.x/pixels.width,y:point.y/pixels.height}]
            )) };
          }
        } catch { qrFailures++; }
      }
      try {
        const scanPages = await scanFilePages(file, progress => {
          setStatus('Reading page ' + progress.page + ' of ' + progress.total + '…');
        }, {
          maxPages: 10,
          keepFrame,
          onPageImage: readQr,
          onCroppedImage: readQr,
          async onImageEvidence(evidence, recognize) {
            setStatus('Checking certificate fields and the QR footer…');
            try { return await supplementImage(evidence,recognize,qrFrame); }
            catch { return {}; }
          }
        });
        setPages(scanPages);
        const nextReport = inspect(scanPages, codes, qrFailures, filename);
        setStatus('Checking issuer record when available…');
        await checkIssuer(nextReport);
        setReport(nextReport);
        if (compact) setScanResults(results => [...results, { evidence:nextReport, id:current.id }]);
        if (current.id) await saveCase(current.id, current.original, nextReport, scanPages, current.review, current.batch);
        setStatus('Analysis complete.');
        return true;
      } catch (error) {
        setStatus(error.message || 'The certificate could not be read.');
      } finally {
        setScanning(false);
      }
    }

    if (compact) {
      return h('section', { className:'space-y-4 px-5 pb-7 lg:px-8 text-slate-900', 'aria-label':'Certificate check results' },
        h('p',{role:'status',className:'text-sm text-slate-700'},status),
        ...scanResults.map(({evidence,id}) => {
          const qrMismatch=evidence.qrCodes.some(code=>code.comparisons.some(item=>item.status==='Mismatch'));
          const issuerMatched=evidence.status==='Issuer record matched';
          const mismatch=evidence.status==='Credential mismatch' || qrMismatch;
          const title=mismatch?'MISMATCH':issuerMatched?'MATCH':'UNVERIFIED';
          const issuer=evidence.checks.find(check=>check.name==='Issuer record');
          const qrReason=qrMismatch
            ? evidence.qrCodes.flatMap(code=>code.comparisons.filter(item=>item.status==='Mismatch').map(item=>`${item.field}: QR "${item.qrValues.join(' / ') || 'none'}" vs printed "${item.printedValues.join(' / ') || 'not extracted'}"`)).join('; ')
            : '';
          const reason=mismatch && evidence.status!=='Credential mismatch'
            ? ('The QR data and printed certificate disagree. ' + qrReason).trim()
            : (issuer?.detail || 'No issuer confirmation obtained.');
          const articleStyle = mismatch
            ? { background: '#fef2f2', border: '2px solid #ef4444', color: '#7f1d1d', borderRadius: '1rem', padding: '1.25rem' }
            : issuerMatched
              ? { background: '#ecfdf5', border: '2px solid #10b981', color: '#064e3b', borderRadius: '1rem', padding: '1.25rem' }
              : { background: '#fffbeb', border: '2px solid #f59e0b', color: '#78350f', borderRadius: '1rem', padding: '1.25rem' };
          const badgeStyle = {
            display: 'inline-block', borderRadius: '9999px', padding: '0.25rem 0.85rem',
            fontSize: '0.85rem', fontWeight: 800, letterSpacing: '0.04em', color: '#ffffff',
            background: mismatch ? '#dc2626' : issuerMatched ? '#16a34a' : '#d97706'
          };
          const reasonStyle = mismatch
            ? { background: '#fee2e2', borderLeft: '4px solid #dc2626', color: '#7f1d1d', borderRadius: '0.75rem', padding: '0.75rem' }
            : issuerMatched
              ? { background: '#d1fae5', borderLeft: '4px solid #16a34a', color: '#064e3b', borderRadius: '0.75rem', padding: '0.75rem' }
              : { background: '#fef3c7', borderLeft: '4px solid #d97706', color: '#78350f', borderRadius: '0.75rem', padding: '0.75rem' };
          const extractedRows=fields.map(([key,label])=>({label,vals:(evidence.fields[key]||[]).map(item=>item.value)})).filter((item,idx)=>item.vals.length>0||idx<4);
          return h('article',{key:id,style:articleStyle},
            h('div',{className:'flex flex-wrap items-center justify-between gap-2'},
              h('span',{style:badgeStyle},title),
              h('span',{className:'text-xs font-semibold',style:{opacity:0.85}},evidence.credentialType||'Certificate')),
            h('p',{className:'mt-2 text-sm font-semibold break-words'},evidence.filename),
            h('div',{className:'mt-3 text-sm',style:reasonStyle},
              h('p',{className:'text-[11px] font-bold uppercase tracking-wider mb-1'},mismatch?'Why it mismatched':issuerMatched?'Why it matched':'Status reason'),
              h('p',{className:'font-medium'},reason)),
            h('dl',{className:'mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs'},
              extractedRows.map(row=>h('div',{key:row.label,className:'rounded-xl p-2.5',style:{background:'rgba(255,255,255,0.9)',border:'1px solid #cbd5e1',color:'#0f172a'}},
                h('dt',{className:'font-medium',style:{color:'#475569'}},row.label),
                h('dd',{className:'font-semibold break-words mt-0.5'},row.vals.join(' / ')||'Not extracted')))),
            evidence.issuerEvidence && h('div',{className:'mt-3 rounded-xl p-3 text-xs space-y-1',style:{background:'#ffffff',border:'1px solid #cbd5e1',color:'#0f172a'}},
              h('p',{className:'font-bold uppercase tracking-wider text-[11px]',style:{color:'#475569'}},'Official Issuer Registry Record'),
              evidence.issuerEvidence.issuer && h('p',null,'Issuer: ',h('strong',null,evidence.issuerEvidence.issuer)),
              evidence.issuerEvidence.holder && h('p',null,'Registered Holder: ',h('strong',null,evidence.issuerEvidence.holder)),
              evidence.issuerEvidence.id && h('p',null,'Official ID: ',h('strong',null,evidence.issuerEvidence.id)),
              evidence.issuerEvidence.course && h('p',null,'Course: ',h('strong',null,evidence.issuerEvidence.course)),
              evidence.issuerEvidence.score && h('p',null,'Score: ',h('strong',null,evidence.issuerEvidence.score+'%')),
              evidence.issuerEvidence.status && h('p',null,'Registry Status: ',h('strong',null,evidence.issuerEvidence.status)),
              evidence.issuerEvidence.source && h('a',{href:evidence.issuerEvidence.source,target:'_blank',rel:'noopener noreferrer',className:'inline-block mt-1 font-semibold underline'},'View official issuer record')),
            h('ul',{className:'mt-3 space-y-1.5 text-xs'},evidence.checks.map(check=>{
              const cBad=/mismatch|conflicting|missing/i.test(check.status);
              const cGood=/matched|decoded|plausible/i.test(check.status);
              const chipStyle = cBad ? { background:'#fee2e2', color:'#991b1b' } : cGood ? { background:'#d1fae5', color:'#065f46' } : { background:'#fef3c7', color:'#92400e' };
              return h('li',{key:check.name,className:'rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2',style:{background:'rgba(255,255,255,0.88)',border:'1px solid #e2e8f0',color:'#0f172a'}},
                h('span',{className:'font-semibold'},check.name),
                h('span',{className:'rounded-full px-2 py-0.5 text-[11px] font-bold',style:chipStyle},check.status),
                h('p',{className:'w-full',style:{color:'#475569'}},check.detail));
            })),
            h('button',{type:'button',className:button+' mt-3',style:{background:'#ffffff',color:'#0f172a'},onClick:()=>shareReport(evidence,emptyReview(),id)},'Download full evidence report')
          );
        })
      );
    }

    return h('section', { className: 'space-y-4 p-4 sm:p-6 text-slate-900' },
      h('div', { className: card },
        h('h2', { className: 'text-xl font-bold' }, 'Review inbox'),
        h('p', { className: 'my-2 text-sm text-slate-600' }, 'Cases and originals are saved in this browser. Download an evidence report to share a copy.'),
        cases.length ? h('ul', { className: 'space-y-2' }, cases.map(item =>
          h('li', { key:item.id }, h('button', {
            type:'button', disabled:scanning || batchRunning || inboxBusy, onClick:()=>openCase(item.id),
            className:'text-left w-full rounded-xl border border-slate-200 p-3 break-words',
            'aria-current':item.id===activeId ? 'true' : undefined
          }, h('span', { className:'block font-semibold' }, item.filename),
          h('span', { className:'text-sm' }, item.decision + ' · ' + new Date(item.updatedAt).toLocaleString())))
        )) : h('p', { className:'text-sm text-slate-600' }, 'No saved cases yet.'),
        h('p', { role:'status', className:'mt-2 text-sm' }, inboxStatus)
      ),
      h('div', { className: card },
        h('label', { htmlFor: 'certificate-review-file', className: 'block mb-2 font-semibold' }, 'Upload certificate'),
        h('p', { className: 'mb-3 text-sm text-slate-600' }, 'PDF, PNG or JPG up to 15 MB. PDFs can have up to 10 pages.'),
        h('input', {
          id: 'certificate-review-file',
          type: 'file',
          accept: '.pdf,.png,.jpg,.jpeg', multiple:true,
          disabled: scanning || batchRunning,
          className: 'block max-w-full text-sm',
          onChange: event => {
            const files = Array.from(event.target.files || []);
            event.target.value = '';
            void openBatch(files);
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
          h('button', { type:'button', className:button, disabled:scanning || batchRunning, onClick:()=>setAdjusting(!adjusting) }, adjusting ? 'Close crop editor' : 'Adjust crop'),
          h('button', { type:'button', className:button, disabled:scanning || batchRunning, onClick:()=>review(originalFile,true) }, 'Scan original photo')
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
              h('input', { className:'block w-full', type:'range', min:0, max:40, value, disabled:scanning || batchRunning,
                onChange:event=>setEdges({...edges,[edge]:Number(event.target.value)}) })
            )
          )),
          h('button', { type:'button', className:button, disabled:scanning || batchRunning, onClick:rescanCrop }, 'Scan selected crop')
        ),
        h('p', { role: 'status', className: 'mt-3 text-sm text-slate-700' }, status)
      ),
      report && h('div', {
        className: card,
        style: report.status === 'Credential mismatch'
          ? { background: '#fef2f2', border: '2px solid #ef4444', color: '#7f1d1d' }
          : report.status === 'Issuer record matched'
            ? { background: '#ecfdf5', border: '2px solid #10b981', color: '#064e3b' }
            : { background: '#fffbeb', border: '2px solid #f59e0b', color: '#78350f' }
      },
        h('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
          h('h2', { className: 'text-xl font-bold' }, 'Certificate Intelligence Report'),
          h('span', {
            style: {
              display: 'inline-block', borderRadius: '9999px', padding: '0.25rem 0.85rem',
              fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: '#ffffff',
              background: report.status === 'Credential mismatch' ? '#dc2626' : report.status === 'Issuer record matched' ? '#16a34a' : '#d97706'
            }
          }, report.status === 'Credential mismatch' ? 'MISMATCH' : report.status === 'Issuer record matched' ? 'MATCH' : report.status)
        ),
        h('p', { className: 'mt-1 break-all text-sm', style: { opacity: 0.85 } }, (report.credentialType || 'Certificate') + ' · ' + report.filename + ' · ' + report.pageCount + ' page(s)'),
        (() => {
          const issuerChk = report.checks.find(item => item.name === 'Issuer record');
          const reasonStyle = report.status === 'Credential mismatch'
            ? { background: '#fee2e2', borderLeft: '4px solid #dc2626', color: '#7f1d1d', borderRadius: '0.75rem', padding: '0.75rem' }
            : report.status === 'Issuer record matched'
              ? { background: '#d1fae5', borderLeft: '4px solid #16a34a', color: '#064e3b', borderRadius: '0.75rem', padding: '0.75rem' }
              : { background: '#fef3c7', borderLeft: '4px solid #d97706', color: '#78350f', borderRadius: '0.75rem', padding: '0.75rem' };
          return h('div', { className: 'mt-3 text-sm', style: reasonStyle },
            h('p', { className: 'text-[11px] font-bold uppercase tracking-wider mb-0.5' }, report.status === 'Credential mismatch' ? 'Why it mismatched' : report.status === 'Issuer record matched' ? 'Why it matched' : 'Verification summary'),
            h('p', { className: 'font-semibold' }, issuerChk?.detail || report.status)
          );
        })(),
        report.issuerEvidence && h('div', { className: 'mt-3 rounded-xl p-3 text-xs grid sm:grid-cols-2 gap-2', style: { background: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a' } },
          report.issuerEvidence.issuer && h('p', null, 'Official Issuer: ', h('strong', null, report.issuerEvidence.issuer)),
          report.issuerEvidence.holder && h('p', null, 'Registered Holder: ', h('strong', null, report.issuerEvidence.holder)),
          report.issuerEvidence.id && h('p', null, 'Official ID: ', h('strong', null, report.issuerEvidence.id)),
          report.issuerEvidence.status && h('p', null, 'Registry Status: ', h('strong', null, report.issuerEvidence.status)),
          report.issuerEvidence.course && h('p', null, 'Course: ', h('strong', null, report.issuerEvidence.course)),
          report.issuerEvidence.score && h('p', null, 'Score: ', h('strong', null, report.issuerEvidence.score + '%')),
          report.issuerEvidence.source && h('a', { href: report.issuerEvidence.source, target: '_blank', rel: 'noopener noreferrer', className: 'underline font-semibold sm:col-span-2' }, 'Open official issuer record')
        ),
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
            code.issuerLookup && h('a', {href:code.issuerLookup,target:'_blank',rel:'noopener noreferrer',className:'underline'},'Open Creadefy verification record'),
            !code.comparisons.length && h('p', null, 'No credential fields found in the QR.'),
            ...code.comparisons.map(result => h('p', { key: result.field },
              result.field + ' · ' + result.status + ' · QR: ' + result.qrValues.join(' / ') +
              ' · Certificate: ' + (result.printedValues.join(' / ') || 'Not extracted')
            ))
          )
        )),
        h('div', { className:'my-4 space-y-3 rounded-xl border border-slate-200 p-4' },
          h('h3', { className:'font-bold' }, 'Reviewer decision'),
          h('label', { className:'block text-sm' }, 'Decision', h('select', {
            className:'ml-2 border rounded p-1', 'aria-label':'Decision', value:reviewer.decision, disabled:inboxBusy,
            onChange:event=>setReviewer({...reviewer, decision:event.target.value})
          }, decisions.map(decision=>h('option',{key:decision},decision)))),
          h('label', { className:'block text-sm' }, 'Reviewer name', h('input', {
            className:'block w-full border rounded p-2', value:reviewer.reviewer, maxLength:120, disabled:inboxBusy,
            onChange:event=>setReviewer({...reviewer, reviewer:event.target.value})
          })),
          h('label', { className:'block text-sm' }, 'Review notes', h('textarea', {
            className:'block w-full border rounded p-2', value:reviewer.notes, maxLength:4000, disabled:inboxBusy,
            onChange:event=>setReviewer({...reviewer, notes:event.target.value})
          })),
          h('details', null, h('summary', { className:'cursor-pointer text-sm font-semibold' }, 'Correct extracted fields'),
            ...fields.map(([key,label])=>h('label',{key,className:'my-2 block text-sm'},label + ' correction', h('input',{
              className:'block w-full border rounded p-2', value:reviewer.corrections[key] || '', maxLength:240, disabled:inboxBusy,
              onChange:event=>setReviewer({...reviewer, corrections:{...reviewer.corrections,[key]:event.target.value}})
            })))
          ),
          h('div', { className:'flex flex-wrap gap-2' },
            h('button', { type:'button', className:button, disabled:inboxBusy || scanning || batchRunning || !activeId,
              onClick:()=>saveCase(activeId,originalFile,report,pages,reviewer) }, 'Save review'),
            h('label', { htmlFor:'certificate-replacement', className:button+' cursor-pointer' }, 'Replace with clearer copy'),
            h('input', { id:'certificate-replacement', className:'sr-only', type:'file', accept:'.pdf,.png,.jpg,.jpeg', disabled:inboxBusy || scanning || batchRunning,
              onChange:event=>{const file=event.target.files?.[0];event.target.value='';void open(file,true)} }),
            h('button', {type:'button', className:'text-sm underline', disabled:inboxBusy || scanning || batchRunning || !originalFile,
              onClick:()=>downloadFile(originalFile,originalFile.name)}, 'Download original'),
            h('button', {type:'button', className:'text-sm underline', disabled:inboxBusy || scanning || batchRunning || !activeId, onClick:removeCase}, 'Remove case')
          )
        ),
        h('p', { className:'mb-2 text-sm text-slate-600' }, 'The shareable report includes reviewer notes and corrections. Share it only with the intended recipient.'),
        h('div', { className:'flex flex-wrap gap-2' },
          h('button', { type:'button', className:button, onClick:()=>shareReport(report,reviewer,activeId) }, 'Download shareable report'),
          h('button', { type:'button', className:button, onClick:()=>download({...report, review:reviewer, caseId:activeId}) }, 'Download report')
        ),
        h('div', { className: 'mt-4 grid gap-4 sm:grid-cols-2' }, pages.filter(page=>page.previewUrl).map(page =>
          h('img', { key: page.page, src: page.previewUrl, loading: 'lazy', className: 'max-h-96 max-w-full rounded-xl border border-slate-200 object-contain',
            alt: 'Certificate preview, page ' + page.page })
        ))
      )
    );
  };
})();
