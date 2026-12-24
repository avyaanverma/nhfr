import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Express, Request } from 'express';

const cookieName = 'nhfr_session';
const lifetime = 8 * 60 * 60 * 1000;

function equal(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function installDemoSession(app: Express) {
  // Use a random 256-bit access code, never a human-chosen password.
  const code = process.env.NHFR_DEMO_CODE;
  const configured = !!code && /^[a-f0-9]{64}$/.test(code);
  const options = {
    httpOnly: true, sameSite: 'lax' as const, path: '/',
    secure: !!process.env.VERCEL || process.env.NODE_ENV === 'production',
  };
  const sign = (payload: string) =>
    createHmac('sha256', code!).update('nhfr-demo:' + payload).digest('hex');

  function authenticated(req: Request) {
    if (!configured) return false;
    const cookie = req.headers.cookie?.split(/;\s*/).find(c => c.startsWith(cookieName + '='));
    const match = cookie?.slice(cookieName.length + 1).match(/^(\d{13}\.[a-f0-9]{32})\.([a-f0-9]{64})$/);
    return !!match && Number(match[1].split('.')[0]) > Date.now() && equal(match[2], sign(match[1]));
  }

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    if (req.method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') {
      res.sendStatus(403);
      return;
    }
    next();
  });
  app.post('/api/v1/session', (req, res) => {
    if (!configured) {
      res.status(503).json({ error: 'Demo access has not been configured.' });
      return;
    }
    if (!req.is('application/json') || typeof req.body?.code !== 'string' || !equal(req.body.code, code)) {
      res.status(401).json({ error: 'Incorrect access code. Please try again.' });
      return;
    }
    const payload = String(Date.now() + lifetime) + '.' + randomBytes(16).toString('hex');
    res.cookie(cookieName, payload + '.' + sign(payload), { ...options, maxAge: lifetime });
    res.json({ ok: true });
  });
  app.delete('/api/v1/session', (_req, res) => {
    res.clearCookie(cookieName, options);
    res.sendStatus(204);
  });
  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' && ['/v1/public/stats', '/v1/public/directory'].includes(req.path)) {
      next();
      return;
    }
    if (!authenticated(req)) {
      res.status(401).json({ error: 'Sign in to open the demo.', reason: 'SESSION_REQUIRED' });
      return;
    }
    next();
  });
}
