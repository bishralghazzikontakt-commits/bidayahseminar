// POST /api/shahada/pdf  →  ملف PDF للشهادة + رمز موقّع لإرسال البريد لاحقاً. لا يُخزَّن شيء.
import { loadConfig, validate, buildPdf } from '../../shahada-server/lib/certificate.mjs';
import crypto from 'node:crypto';
import { json, sign, isOpen, validMail, readBody } from '../../shahada-server/lib/common.mjs';
// رمز الحضور المعروض على شاشة المسجد: يُتحقق منه هنا فقط (بصمة scrypt). لتغييره: متغير البيئة SHAHADA_CODE في Netlify يتقدّم على البصمة.
const CODE_SALT = '49223dedba2e6dfca7d18b7c28278d5b', CODE_HASH = 'd8de6effaa8c5029aca6eaab177133837ed7aa1bfc9359930f997b6fdf309dc2';
const toLatin = (v) => String(v ?? '').replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, (d) => d.charCodeAt(0) - 0x6F0).replace(/\D/g, '');
function codeOk(v) {
  const c = toLatin(v); if (c.length < 4 || c.length > 8) return false;
  const env = process.env.SHAHADA_CODE;
  if (env) return crypto.timingSafeEqual(crypto.createHash('sha256').update(c).digest(), crypto.createHash('sha256').update(toLatin(env)).digest());
  const got = crypto.scryptSync(c, Buffer.from(CODE_SALT, 'hex'), 32, { N: 16384 });
  return crypto.timingSafeEqual(got, Buffer.from(CODE_HASH, 'hex'));
}
const cfg = loadConfig();
export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!isOpen(cfg)) return json({ error: 'closed' }, 403);
  const b = await readBody(req);
  if (!b) return json({ error: 'generic' }, 400);
  if (b.website) return json({ error: 'generic' }, 400);          // honeypot
  if (b.attest !== true) return json({ error: 'attest' }, 400);   // إقرار: حضور في المسجد أو مشاهدة كل الدروس في البث
  if (b.consent !== true) return json({ error: 'consent' }, 400);
  const MAIL_ON = !!cfg.email?.enabled;
  const email = MAIL_ON ? String(b.email || '').trim() : '';
  if (MAIL_ON && !validMail(email)) return json({ error: 'email' }, 400);
  const v = validate(cfg, b); if (v.error) return json({ error: v.error }, 400);
  let pdf;
  try { pdf = await buildPdf(cfg, v.name, v.ids); }
  catch (e) { if (e.code === 'chars') return json({ error: 'chars' }, 400); console.error(e); return json({ error: 'generic' }, 500); }
  const token = MAIL_ON ? sign({ n: v.name, t: v.ids, e: email, l: b.lang === 'de' ? 'de' : 'ar', x: Date.now() + 6 * 3600e3, r: Math.random().toString(36).slice(2, 10) }) : '';
  return new Response(pdf, { status: 200, headers: {
    'content-type': 'application/pdf', 'content-disposition': `inline; filename="${cfg.fileName}"`,
    'cache-control': 'no-store, private', ...(token ? { 'x-mail-token': token } : {}), 'x-content-type-options': 'nosniff' } });
};
export const config = { path: '/api/shahada/pdf' };
