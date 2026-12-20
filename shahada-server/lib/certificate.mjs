// يولّد شهادة PDF: قالب متجه جاهز (لكل تركيبة متون) + اسم الحاضر مرسوماً كمسارات متجهة
// التشكيل العربي عبر HarfBuzz، فلا يعتمد على خطوط جهاز المستخدم.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { PDFDocument, rgb } from 'pdf-lib';
import * as hb from 'harfbuzzjs';

const CANDIDATES = [process.env.SHAHADA_ROOT, process.env.LAMBDA_TASK_ROOT && path.join(process.env.LAMBDA_TASK_ROOT, 'shahada-server'), path.join(process.cwd(), 'shahada-server'), path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')].filter(Boolean);
const ROOT = CANDIDATES.find((r) => fs.existsSync(path.join(r, 'templates', 'namebox.json'))) || CANDIDATES[0];
const cache = {};
const read = (p) => (cache[p] ??= fs.readFileSync(path.join(ROOT, p)));

export function loadConfig() {
  const src = fs.readFileSync(path.join(ROOT, '..', 'shahada', 'config.js'), 'utf8');
  const ctx = { window: {} }; vm.runInNewContext(src, ctx, { timeout: 200 });
  return ctx.window.CONFIG;
}

// ---------- الخط ----------
let FONT;
function font() {
  if (FONT) return FONT;
  const face = new hb.Face(new hb.Blob(read('fonts/Amiri-Bold.ttf')), 0);
  const f = new hb.Font(face); f.setScale(face.upem, face.upem);
  FONT = { face, font: f, upem: face.upem, paths: new Map() };
  return FONT;
}

// ---------- تنظيف الاسم (نفس قواعد الواجهة) ----------
export function cleanName(s) {
  return String(s ?? '').normalize('NFC')
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2066-\u2069<>{}\[\]\\]/g, '')
    .replace(/\s+/g, ' ').trim();
}

// ---------- اتجاه النص (Bidi مبسّط يكفي للأسماء) ----------
const isR = (c) => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(c);
const isL = (c) => /[\p{L}\p{N}]/u.test(c) && !isR(c);
function runs(text) {
  const ch = [...text];
  const firstStrong = ch.find((c) => isR(c) || isL(c));
  const base = firstStrong && isL(firstStrong) ? 'L' : 'R';
  const t = ch.map((c) => (isR(c) ? 'R' : isL(c) ? 'L' : 'N'));
  // علامات التشكيل والمحايدات تأخذ اتجاه ما حولها
  for (let i = 0; i < t.length; i++) if (t[i] === 'N') {
    let a = null, b = null;
    for (let j = i - 1; j >= 0; j--) if (t[j] !== 'N') { a = t[j]; break; }
    for (let j = i + 1; j < t.length; j++) if (t[j] !== 'N') { b = t[j]; break; }
    t[i] = (a && a === b) ? a : (/\p{M}/u.test(ch[i]) && a ? a : base);
  }
  const out = [];
  ch.forEach((c, i) => { const l = out[out.length - 1]; if (l && l.dir === t[i]) l.text += c; else out.push({ dir: t[i], text: c }); });
  if (base === 'R') out.reverse();           // الترتيب البصري من اليسار لليمين
  return out;
}

function shapeRun(run) {
  const F = font(); const buf = new hb.Buffer();
  buf.addText(run.text); buf.setDirection(run.dir === 'R' ? hb.Direction.RTL : hb.Direction.LTR);
  buf.guessSegmentProperties(); hb.shape(F.font, buf);
  const gl = buf.getGlyphInfosAndPositions(); return gl;
}

export function layoutName(name) {
  const rs = runs(name).map(shapeRun);
  const glyphs = rs.flat();
  const missing = glyphs.some((g) => g.codepoint === 0);
  const width = glyphs.reduce((s, g) => s + g.xAdvance, 0) / font().upem; // بوحدة em
  return { glyphs, width, missing };
}

function glyphPath(g) {
  const F = font();
  if (!F.paths.has(g)) {
    const cmds = F.font.glyphToJson(g);
    // pdf-lib يقلب المحور الصادي في drawSvgPath، والخط بإحداثيات للأعلى؛ لذا نقلب هنا
    F.paths.set(g, cmds.map((c) => c.type + c.values.map((v, i) => (i % 2 ? -v : v).toFixed(1)).join(' ')).join(''));
  }
  return F.paths.get(g);
}

const NAVY = rgb(0x12 / 255, 0x27 / 255, 0x39 / 255);

export function validate(cfg, body) {
  const name = cleanName(body?.name);
  const letters = (name.match(/\p{L}/gu) || []).length;
  if (name.length < 3 || name.length > 120 || letters < 2) return { error: 'name' };
  const valid = cfg.texts.map((t) => t.id);
  const ids = [...new Set((Array.isArray(body?.texts) ? body.texts : []).map(Number))].filter((x) => valid.includes(x)).sort();
  if (!ids.length || ids.length !== (body.texts || []).length) return { error: 'texts' };
  return { name, ids };
}

export async function buildPdf(cfg, name, ids) {
  const key = ids.join('');
  const box = JSON.parse(read('templates/namebox.json'))[key];
  const doc = await PDFDocument.load(read(`templates/t${key}.pdf`));
  const page = doc.getPage(0); const H = page.getHeight();
  const L = layoutName(name);
  if (L.missing) { const e = new Error('unsupported-chars'); e.code = 'chars'; throw e; }
  const avail = box.right - box.left;
  let size = 22; while (size > 9 && L.width * size > avail) size -= 0.5;
  const scale = size / font().upem;
  let x = box.right - L.width * size; const y = H - box.baseline;
  for (const g of L.glyphs) {
    const p = glyphPath(g.codepoint);
    if (p) page.drawSvgPath(p, { x: x + (g.xOffset || 0) * scale, y: y + (g.yOffset || 0) * scale, scale, color: NAVY, borderWidth: 0 });
    x += g.xAdvance * scale;
  }
  doc.setTitle('شهادة حضور – ' + cfg.course.ar);
  doc.setAuthor('مركز بداية – Bidāyah'); doc.setSubject(cfg.course.de);
  doc.setCreator('Bidāyah'); doc.setProducer('Bidāyah'); doc.setKeywords([]);
  const d = new Date(0); doc.setCreationDate(d); doc.setModificationDate(d); // لا نخزّن وقت الإصدار
  return doc.save({ useObjectStreams: true });
}
