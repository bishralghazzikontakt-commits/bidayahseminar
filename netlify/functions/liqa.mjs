// واجهة التسجيل والتذاكر — Netlify Functions + Netlify Blobs
// المسارات:  POST /api/liqa/register · GET /api/liqa/ticket?id= · POST /api/liqa/checkin · POST /api/liqa/stats · POST /api/liqa/export · POST /api/liqa/wipe
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const ALPH = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const newId = () => { const b = crypto.randomBytes(10); let s = ''; for (const x of b) s += ALPH[x % 31]; return s; };
const validId = (v) => typeof v === 'string' && /^[2-9A-HJKMNP-Z]{10}$/.test(v);

function cfg() {
  const roots = [process.env.LIQA_ROOT, path.join(process.cwd(), 'liqa'), process.env.LAMBDA_TASK_ROOT && path.join(process.env.LAMBDA_TASK_ROOT, 'liqa'), path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../liqa')].filter(Boolean);
  const f = roots.map((r) => path.join(r, 'config.js')).find((p) => fs.existsSync(p));
  const c = { window: {} }; vm.runInNewContext(fs.readFileSync(f, 'utf8'), c, { timeout: 200 }); return c.window.LIQA;
}
let CFG; const C = () => (CFG ??= cfg());
function berlin(d = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t).value; return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}
// الرموز: متغيرات البيئة إن وُجدت، وإلا بصمات (scrypt) للرموز التي سُلّمت للمسؤول — الرمز نفسه غير محفوظ هنا
const HASH = { LIQA_DOOR_PIN: 'feaded583586e49d21481684978e4205:0d0cb3f82be9be9a6b8f0cff71bc4abd19e2ae794d422f49455bb5696a523d07', LIQA_ADMIN_PIN: 'db9eda514910ec9f9fe4303d47766960:a1e11d6ab0cc86c8934dc395a1446930b2960170d8c8199de44d8d243e8a2933' };
const pinOk = (given, envName) => {
  if (typeof given !== 'string' || given.length < 6 || given.length > 64) return false;
  const want = process.env[envName];
  if (want && want.length >= 6) {
    const a = crypto.createHash('sha256').update(given).digest(), b = crypto.createHash('sha256').update(want).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const [salt, hex] = HASH[envName].split(':');
  const got = crypto.scryptSync(given.trim().toUpperCase(), salt, 32, { N: 16384 });
  return crypto.timingSafeEqual(got, Buffer.from(hex, 'hex'));
};
const doorOk = (p) => pinOk(p, 'LIQA_DOOR_PIN') || pinOk(p, 'LIQA_ADMIN_PIN');
const adminOk = (p) => pinOk(p, 'LIQA_ADMIN_PIN');
const clean = (s) => String(s ?? '').normalize('NFC').replace(/[\u0000-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2066-\u2069<>{}\[\]\\]/g, '').replace(/\s+/g, ' ').trim();
async function body(req) { const t = await req.text(); if (t.length > 2000) return null; try { return JSON.parse(t); } catch { return null; } }

let memStore;
async function store() {
  if (process.env.LIQA_MEMORY_STORE) {
    memStore ??= new Map();
    return { get: async (k) => memStore.get(k) ?? null, set: async (k, v) => { memStore.set(k, v); }, del: async (k) => memStore.delete(k),
      list: async (pre) => [...memStore.keys()].filter((k) => k.startsWith(pre)) };
  }
  const { getStore } = await import('@netlify/blobs'); const s = getStore({ name: 'liqa', consistency: 'strong' });
  return { get: (k) => s.get(k, { type: 'json' }), set: (k, v) => s.setJSON(k, v), del: (k) => s.delete(k),
    list: async (pre) => { const out = []; for await (const page of s.list({ prefix: pre, paginate: true })) out.push(...page.blobs.map((b) => b.key)); return out; } };
}
async function all(st) {
  const keys = await st.list('t/'); const out = [];
  for (let i = 0; i < keys.length; i += 40) out.push(...(await Promise.all(keys.slice(i, i + 40).map(async (k) => ({ id: k.slice(2), ...(await st.get(k)) })))));
  return out.filter((x) => x.n);
}
const pub = (id, t) => ({ id, name: t.n, men: t.m, women: t.w, at: t.at, in: t.in || null });

export default async (req, context) => {
  const url = new URL(req.url); const route = url.pathname.replace(/^\/api\/liqa\/?/, '');
  const st = await store();
  try {
    if (route === 'register' && req.method === 'POST') {
      const c = C(); const now = berlin();
      if (!c.registration.open || now < c.registration.start || now > c.registration.end) return json({ error: 'closed' }, 403);
      const b = await body(req); if (!b || b.website) return json({ error: 'bad' }, 400);
      if (b.consent !== true) return json({ error: 'consent' }, 400);
      const n = clean(b.name); const letters = (n.match(/\p{L}/gu) || []).length;
      if (n.length < 2 || n.length > 80 || letters < 2) return json({ error: 'name' }, 400);
      const m = Number(b.men), w = Number(b.women), max = c.maxPerTicket || 8;
      if (![m, w].every((x) => Number.isInteger(x) && x >= 0 && x <= max) || m + w < 1) return json({ error: 'count' }, 400);
      // حدّ لطيف لكل شبكة: 60 تذكرة في الساعة (الناس يسجّلون من بيوتهم)
      const ip = context?.ip || req.headers.get('x-nf-client-connection-ip') || 'x';
      const rk = 'r/' + crypto.createHash('sha256').update(ip + '|' + now.slice(0, 13) + '|' + (process.env.LIQA_ADMIN_PIN || '')).digest('hex').slice(0, 24);
      const r = (await st.get(rk)) || { c: 0 }; if (r.c >= 60) return json({ error: 'busy' }, 429);
      r.c++; await st.set(rk, r);
      const id = newId(); const t = { n, m, w, at: new Date().toISOString(), in: null };
      await st.set('t/' + id, t);
      return json({ ok: true, ticket: pub(id, t) });
    }
    if (route === 'ticket' && req.method === 'GET') {
      const id = url.searchParams.get('id'); if (!validId(id)) return json({ error: 'notfound' }, 404);
      const t = await st.get('t/' + id); if (!t) return json({ error: 'notfound' }, 404);
      return json({ ok: true, ticket: pub(id, t) });
    }
    const b = req.method === 'POST' ? await body(req) : null;
    if (route === 'checkin' && req.method === 'POST') {
      if (!b || !doorOk(b.pin)) return json({ error: 'pin' }, 401);
      const id = String(b.id || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
      if (!validId(id)) return json({ status: 'invalid' });
      const t = await st.get('t/' + id); if (!t) return json({ status: 'invalid' });
      if (t.in) return json({ status: 'used', ticket: pub(id, t) });
      if (b.dry) return json({ status: 'valid', ticket: pub(id, t) });
      t.in = new Date().toISOString(); await st.set('t/' + id, t);
      return json({ status: 'ok', ticket: pub(id, t) });
    }
    if (route === 'stats' && req.method === 'POST') {
      if (!b || !doorOk(b.pin)) return json({ error: 'pin' }, 401);
      const L = await all(st); const s = { tickets: L.length, men: 0, women: 0, inTickets: 0, inMen: 0, inWomen: 0 };
      for (const t of L) { s.men += t.m; s.women += t.w; if (t.in) { s.inTickets++; s.inMen += t.m; s.inWomen += t.w; } }
      return json({ ok: true, stats: s, admin: adminOk(b.pin) });
    }
    if (route === 'export' && req.method === 'POST') {
      if (!b || !adminOk(b.pin)) return json({ error: 'pin' }, 401);
      const L = (await all(st)).sort((a, z) => a.at.localeCompare(z.at));
      const q = (v) => '"' + String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"';
      const csv = '\uFEFF' + ['الاسم,رجال,نساء,وقت التسجيل,وقت الدخول,الرمز', ...L.map((t) => [q(t.n), t.m, t.w, q(berlin(new Date(t.at)).replace('T', ' ')), q(t.in ? berlin(new Date(t.in)).replace('T', ' ') : ''), t.id].join(','))].join('\r\n');
      return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="liqa-tickets.csv"', 'cache-control': 'no-store' } });
    }
    if (route === 'wipe' && req.method === 'POST') {
      if (!b || !adminOk(b.pin) || b.confirm !== 'حذف') return json({ error: 'pin' }, 401);
      const keys = [...(await st.list('t/')), ...(await st.list('r/'))];
      for (let i = 0; i < keys.length; i += 40) await Promise.all(keys.slice(i, i + 40).map((k) => st.del(k)));
      return json({ ok: true, deleted: keys.length });
    }
    return json({ error: 'notfound' }, 404);
  } catch (e) { console.error(e); return json({ error: 'server' }, 500); }
};
export const config = { path: '/api/liqa/*' };
