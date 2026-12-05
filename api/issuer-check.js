const origin = 'https://www.creadefy.com';

async function readRecord(id) {
  const url = origin + '/verify/' + encodeURIComponent(id);
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(8500),
    headers: {accept:'text/html'}
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('text/html')) return null;
  let html = '';
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    html += chunk;
    if (html.length > 350000) return null;
  }
  const serialized = html.match(/\\"verificationUrl\\"\s*:\s*\\"(https:\/\/(?:www\.)?creadefy\.com\/verify\/[A-Za-z0-9_-]+)\\"\s*,\s*\\"recipientName\\"\s*:\s*\\"([^"\\]{1,160})\\"\s*,\s*\\"status\\"\s*:\s*\\"([A-Z_]+)\\"/);
  if (!serialized || new URL(serialized[1]).pathname !== '/verify/' + id) return null;
  return { id, holder:serialized[2], status:serialized[3], url };
}

async function fetchCreadefy(request, response, url) {
  response.setHeader('Cache-Control','no-store');
  response.setHeader('Content-Type','application/json');
  const id = url.searchParams.get('id') || '';
  if (request.method !== 'GET' || !/^[A-Za-z0-9][A-Za-z0-9_-]{4,79}$/.test(id)) {
    response.writeHead(400).end(JSON.stringify({record:null}));
    return;
  }
  try {
    const record = await readRecord(id);
    response.end(JSON.stringify({record}));
  } catch {
    response.end(JSON.stringify({record:null}));
  }
}

async function fetchCs50(request,response,url) {
  const id=url.searchParams.get('id') || '';
  if(request.method!=='GET' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) {
    response.writeHead(400).end(); return;
  }
  try {
    const upstream=await fetch('https://certificates.cs50.io/'+id+'.pdf?size=letter',{
      redirect:'error',signal:AbortSignal.timeout(10000)
    });
    if(!upstream.ok || !upstream.headers.get('content-type')?.startsWith('application/pdf')) {
      response.writeHead(502).end(); return;
    }
    const parts=[]; let size=0;
    for await(const part of upstream.body){
      size+=part.length;
      if(size>3000000){response.writeHead(502).end();return;}
      parts.push(part);
    }
    response.writeHead(200,{'Content-Type':'application/pdf','Cache-Control':'no-store'}).end(Buffer.concat(parts));
  }catch{ response.writeHead(502).end(); }
}

async function fetchNptel(request,response,url) {
  const id=url.searchParams.get('id') || '';
  response.setHeader('Content-Type','application/json');
  response.setHeader('Cache-Control','no-store');
  if(request.method!=='GET' || !/^NOC-(?:[A-Z0-9]{4}-){2}[A-Z0-9]{5}$/.test(id)) {
    response.writeHead(400).end(JSON.stringify({record:null})); return;
  }
  try {
    const reply=await fetch('https://beta.nptel.ac.in/verify/'+id,{
      redirect:'error',signal:AbortSignal.timeout(8500)
    });
    if(!reply.ok || !reply.headers.get('content-type')?.startsWith('text/html')) throw new Error('Unavailable');
    let html='';
    for await(const part of reply.body.pipeThrough(new TextDecoderStream())){
      html+=part;
      if(html.length>100000) throw new Error('Unexpected page size');
    }
    const heading=html.match(/<div class="sr">\s*<h1>([^<]{1,160})<\/h1>\s*<p>([^<]{1,400})<\/p>/i);
    const fields=Object.fromEntries([...html.matchAll(/<dt>([^<]+)<\/dt>\s*<dd>([^<]+)<\/dd>/gi)].map(entry=>[entry[1],entry[2]]));
    const score=fields['Final score']?.match(/^([0-9]+(?:\.[0-9]+)?)\s*\/\s*100$/);
    if(!heading || fields.Certificate!==id || !fields.Status) throw new Error('Record not recognized');
    const [course,cycle,institution]=heading[2].split('·').map(value=>value.trim());
    response.end(JSON.stringify({record:{id,holder:heading[1].trim(),course,cycle,institution,score:score?.[1],status:fields.Status,url:'https://nptel.ac.in/verify/'+id}}));
  }catch{response.end(JSON.stringify({record:null}));}
}


module.exports = async function issuerCheck(request,response) {
  const url=new URL(request.url,'http://localhost');
  const handlers=new Map([['cs50',fetchCs50],['nptel',fetchNptel],['creadefy',fetchCreadefy]]);
  const handler=handlers.get(url.searchParams.get('issuer'));
  if(!handler){ response.writeHead(400).end(); return; }
  await handler(request,response,url);
};
