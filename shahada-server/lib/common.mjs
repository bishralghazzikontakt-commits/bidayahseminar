import crypto from 'node:crypto';
export const json = (obj, status = 200, headers = {}) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const SECRET = () => { const s = process.env.SHAHADA_SECRET; if (!s || s.length < 24) throw new Error('SHAHADA_SECRET missing'); return s; };
const b64u = (b) => Buffer.from(b).toString('base64url');
export function sign(payload) { const p = b64u(JSON.stringify(payload)); return p + '.' + crypto.createHmac('sha256', SECRET()).update(p).digest('base64url'); }
export function verify(tok) {
  if (typeof tok !== 'string' || tok.length > 2000) return null;
  const [p, s] = tok.split('.'); if (!p || !s) return null;
  const exp = crypto.createHmac('sha256', SECRET()).update(p).digest('base64url');
  if (s.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(exp))) return null;
  try { const d = JSON.parse(Buffer.from(p, 'base64url').toString()); return d.x > Date.now() ? d : null; } catch { return null; }
}
export const hash = (v) => crypto.createHmac('sha256', SECRET()).update(String(v)).digest('hex').slice(0, 40);
export function berlinNow() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value; return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}
export const isOpen = (cfg) => { const n = berlinNow(); return cfg.issuing.open && n >= cfg.issuing.start && n <= cfg.issuing.end; };
export const validMail = (v) => typeof v === 'string' && v.length <= 160 && /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(v);
export async function readBody(req, max = 4000) {
  const t = await req.text(); if (t.length > max) return null; try { return JSON.parse(t); } catch { return null; }
}
