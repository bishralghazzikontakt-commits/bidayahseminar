// POST /api/shahada/pdf  →  ملف PDF للشهادة + رمز موقّع لإرسال البريد لاحقاً. لا يُخزَّن شيء.
import { loadConfig, validate, buildPdf } from '../../shahada-server/lib/certificate.mjs';
import { json, sign, isOpen, validMail, readBody } from '../../shahada-server/lib/common.mjs';
const cfg = loadConfig();
export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!isOpen(cfg)) return json({ error: 'closed' }, 403);
  const b = await readBody(req);
  if (!b) return json({ error: 'generic' }, 400);
  if (b.website) return json({ error: 'generic' }, 400);          // honeypot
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
