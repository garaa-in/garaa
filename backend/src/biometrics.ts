import express, { Response } from 'express';
import { spawn, ChildProcessWithoutNullStreams } from 'node:child_process';
import path from 'node:path';
import { createInterface } from 'node:readline';
import rateLimit from 'express-rate-limit';

const root = path.resolve(__dirname, '..');
const python = process.env.GARAA_FACE_PYTHON || path.join(root, '.venv',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
type Job = { input: string; res: Response };
const queue: Job[] = [];
let worker: ChildProcessWithoutNullStreams | undefined;
let current: Job | undefined;
let timer: NodeJS.Timeout;

function retry(res: Response, problem: string, code = 503) {
  if (!res.destroyed) res.status(code).json({ status: 'RETRY', problem });
}

function stop(child: ChildProcessWithoutNullStreams) {
  if (child !== worker) return;
  clearTimeout(timer);
  worker = undefined;
  child.kill();
  if (current) retry(current.res, 'Face processing unavailable. Restart the scan.');
  current = undefined;
  for (const job of queue.splice(0)) retry(job.res, 'Restart the scan.');
}

function launch() {
  const child = spawn(python, ['-u', path.join(root, 'face_worker.py')], { cwd: root });
  child.stderr.resume();
  child.on('error', () => stop(child));
  child.stdin.on('error', () => stop(child));
  child.on('exit', () => stop(child));
  createInterface({ input: child.stdout }).on('line', line => {
    if (worker !== child || !current) return;
    try {
      const result = JSON.parse(line);
      if (!current.res.destroyed) current.res.json(result);
    } catch {
      stop(child);
      return;
    }
    current = undefined;
    clearTimeout(timer);
    timer = setTimeout(() => stop(child), 180000);
    pump();
  });
  return child;
}

function pump() {
  if (current) return;
  while (queue.length && queue[0].res.destroyed) queue.shift();
  current = queue.shift();
  if (!current) return;
  const child = worker ??= launch();
  clearTimeout(timer);
  timer = setTimeout(() => stop(child), 25000);
  child.stdin.write(current.input + '\n');
  current.input = '';
}

export const biometrics = express.Router();
biometrics.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const origin = req.get('origin');
  if (origin && !['https://garaa.in', 'https://www.garaa.in', 'http://localhost:5173',
    'http://127.0.0.1:5173', 'http://localhost:4000', 'http://127.0.0.1:4000'].includes(origin)) {
    return retry(res, 'Origin blocked.', 403);
  }
  next();
});
const limit = (max: number) => rateLimit({ windowMs: 60000, max,
  handler: (_req, res) => retry(res, 'Slow down and retry shortly.', 429) });
const image = (size: string) => express.raw({type:['image/jpeg','image/png'],limit:size,inflate:false});
biometrics.post('/portrait', limit(12), image('4mb'), submit);
biometrics.post(['/track','/compare'], limit(600), image('512kb'), submit);
biometrics.delete('/session', limit(60), submit);

function submit(req: express.Request, res: Response) {
  const action = req.method === 'DELETE' ? 'close' : req.path.slice(1).replace(/\/$/, '').toLowerCase();
  const key = req.get('x-face-session') || '';
  if (action !== 'portrait' && !/^[\w-]{43}$/.test(key)) return retry(res, 'Scan the ID portrait first.', 400);
  if (action !== 'close' && (!Buffer.isBuffer(req.body) || !req.body.length)) {
    return retry(res, 'Select a JPEG or PNG.', 415);
  }
  if (queue.length >= 6) return retry(res, 'Scanner busy. Retry shortly.');
  const input = JSON.stringify({ action, key, image: action === 'close' ? '' : req.body.toString('base64') });
  queue.push({input, res});
  pump();
}
const badUpload: express.ErrorRequestHandler = (err, _req, res, _next) => {
  retry(res, 'Use a smaller JPEG or PNG.', err.status === 413 ? 413 : 400);
};
biometrics.use(badUpload);
