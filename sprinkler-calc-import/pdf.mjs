// Minimal in-browser PDF text reader for calc reports (no libraries, no network, no AI).
// Reads real text layers only: Flate streams, object streams, simple and Type0 fonts with or without ToUnicode.
// It never guesses glyphs. A page whose fonts have no usable text mapping (Type 3 fonts without ToUnicode, scans)
// is reported as having no text layer, and the caller says so instead of reading garbage.

const td = new TextDecoder('latin1');

function ascii85(bytes) {
  const t = td.decode(bytes).replace(/\s/g, '').replace(/^<~/, ''); const end = t.indexOf('~>'); const d = end >= 0 ? t.slice(0, end) : t;
  const out = []; let grp = [];
  for (const ch of d) {
    if (ch === 'z' && !grp.length) { out.push(0, 0, 0, 0); continue; }
    grp.push(ch.charCodeAt(0) - 33);
    if (grp.length === 5) { let v = 0; for (const x of grp) v = v * 85 + x; out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); grp = []; }
  }
  if (grp.length > 1) { const n = grp.length; while (grp.length < 5) grp.push(84); let v = 0; for (const x of grp) v = v * 85 + x; const b = [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; out.push(...b.slice(0, n - 1)); }
  return new Uint8Array(out);
}
function asciiHex(bytes) { const h = td.decode(bytes).replace(/[^0-9a-fA-F>]/g, '').split('>')[0]; const out = []; for (let i = 0; i < h.length; i += 2) out.push(parseInt((h.slice(i, i + 2) + '0').slice(0, 2), 16)); return new Uint8Array(out); }

async function inflate(bytes) {
  const ds = new DecompressionStream('deflate');
  const w = ds.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {});
  const buf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(buf);
}

// ---------- object parser ----------
const WS = ' \t\r\n\f\0';
const DELIM = '()<>[]{}/%';
function skipWs(s, i) {
  for (;;) {
    while (i < s.length && WS.includes(s[i])) i++;
    if (s[i] === '%') { while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++; } else return i;
  }
}
function parseValue(s, i) {
  i = skipWs(s, i);
  const c = s[i];
  if (c === '<' && s[i + 1] === '<') {
    const d = {}; i += 2;
    for (;;) {
      i = skipWs(s, i);
      if (s[i] === '>' && s[i + 1] === '>') return [d, i + 2];
      if (i >= s.length) return [d, i];
      const [k, j] = parseValue(s, i); const [v, j2] = parseValue(s, j);
      if (k && k.name !== undefined) d[k.name] = v; i = j2;
    }
  }
  if (c === '[') {
    const a = []; i++;
    for (;;) {
      i = skipWs(s, i);
      if (s[i] === ']' || i >= s.length) return [a, i + 1];
      const [v, j] = parseValue(s, i); a.push(v); i = j;
    }
  }
  if (c === '/') {
    let j = i + 1; let n = '';
    while (j < s.length && !WS.includes(s[j]) && !DELIM.includes(s[j])) {
      if (s[j] === '#' && /^[0-9a-f]{2}$/i.test(s.slice(j + 1, j + 3))) { n += String.fromCharCode(parseInt(s.slice(j + 1, j + 3), 16)); j += 3; } else n += s[j++];
    }
    return [{ name: n }, j];
  }
  if (c === '(') {
    let depth = 1, j = i + 1, out = '';
    while (j < s.length && depth) {
      const ch = s[j];
      if (ch === '\\') {
        const n = s[j + 1];
        if (/[0-7]/.test(n)) { let o = n, k = j + 2; while (o.length < 3 && /[0-7]/.test(s[k])) o += s[k++]; out += String.fromCharCode(parseInt(o, 8) & 255); j = k; continue; }
        out += ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[n] ?? (n === '\n' || n === '\r' ? '' : n)); j += 2; continue;
      }
      if (ch === '(') depth++; else if (ch === ')') { depth--; if (!depth) break; }
      out += ch; j++;
    }
    return [{ str: out }, j + 1];
  }
  if (c === '<') {
    const j = s.indexOf('>', i); let h = s.slice(i + 1, j).replace(/\s/g, ''); if (h.length % 2) h += '0';
    let out = ''; for (let k = 0; k < h.length; k += 2) out += String.fromCharCode(parseInt(h.slice(k, k + 2), 16));
    return [{ str: out }, j + 1];
  }
  const m = /^[^\s()<>[\]{}/%]+/.exec(s.slice(i, i + 40));
  if (!m) return [null, i + 1];
  const tok = m[0];
  if (/^[+-]?\d+$/.test(tok)) {
    const r = /^\s+(\d+)\s+R(?![\w])/.exec(s.slice(i + tok.length, i + tok.length + 24));
    if (r && /^\d+$/.test(tok)) return [{ ref: +tok }, i + tok.length + r[0].length];
  }
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(tok)) return [parseFloat(tok), i + tok.length];
  if (tok === 'true') return [true, i + 4];
  if (tok === 'false') return [false, i + 5];
  if (tok === 'null') return [null, i + 4];
  return [{ op: tok }, i + tok.length];
}

// ---------- document ----------
async function load(bytes) {
  const s = td.decode(bytes);
  const objs = new Map(); const problems = [];
  if (/\/Encrypt\b/.test(s.slice(-4096)) || /\/Encrypt\s+\d+\s+\d+\s+R/.test(s)) problems.push('The PDF is encrypted.');
  const re = /(?:^|[\r\n\s])(\d+)\s+(\d+)\s+obj\b/g; let m;
  while ((m = re.exec(s))) {
    const num = +m[1]; const start = m.index + m[0].length;
    const [val, j] = parseValue(s, start);
    let stream = null;
    if (val && typeof val === 'object' && !Array.isArray(val) && !val.name && !val.ref && !val.str) {
      const k = skipWs(s, j);
      if (s.startsWith('stream', k)) {
        let p = k + 6; if (s[p] === '\r') p++; if (s[p] === '\n') p++;
        const len = typeof val.Length === 'number' ? val.Length : -1;
        if (len >= 0 && s.startsWith('endstream', skipWs(s, p + len))) stream = bytes.subarray(p, p + len);
        else { const e = s.indexOf('endstream', p); if (e > 0) { let q = e; if (s[q - 1] === '\n') q--; if (s[q - 1] === '\r') q--; stream = bytes.subarray(p, q); } }
      }
    }
    objs.set(num, { dict: val, stream });
  }
  const get = (v) => { let g = 0; while (v && v.ref !== undefined && g++ < 20) { const o = objs.get(v.ref); v = o ? o.dict : null; } return v; };
  const names = (v) => { v = get(v); return v === undefined || v === null ? [] : (Array.isArray(v) ? v.map((x) => get(x)) : [v]).map((x) => x && x.name).filter(Boolean); };
  async function data(v) {
    const o = v && v.ref !== undefined ? objs.get(v.ref) : v;
    if (!o || !o.stream) return null;
    const dict = get(o.dict); let b = o.stream;
    const f = names(dict.Filter);
    for (const n of f) {
      if (n === 'FlateDecode' || n === 'Fl') {
        try { b = await inflate(b); } catch { problems.push('A compressed stream could not be read.'); return null; }
        const dp = get(Array.isArray(dict.DecodeParms) ? dict.DecodeParms[0] : dict.DecodeParms);
        if (dp && dp.Predictor > 1) problems.push('A stream uses a predictor, which is not supported.');
      } else if (n === 'ASCII85Decode' || n === 'A85') b = ascii85(b);
      else if (n === 'ASCIIHexDecode' || n === 'AHx') b = asciiHex(b);
      else { problems.push('Unsupported stream filter ' + n + '.'); return null; }
    }
    return b;
  }
  // expand object streams
  for (const [n, o] of [...objs]) {
    const d = o.dict;
    if (d && d.Type && d.Type.name === 'ObjStm' && o.stream) {
      const b = await data({ ref: n }); if (!b) continue;
      const t = td.decode(b); const N = get(d.N), First = get(d.First);
      const hdr = t.slice(0, First).trim().split(/\s+/).map(Number);
      for (let k = 0; k < N; k++) { const num = hdr[2 * k], off = hdr[2 * k + 1]; if (!objs.has(num)) objs.set(num, { dict: parseValue(t, First + off)[0], stream: null }); }
    }
  }
  return { objs, get, names, data, problems, s };
}

// ---------- fonts ----------
const GLYPH = { space: ' ', period: '.', comma: ',', colon: ':', semicolon: ';', slash: '/', backslash: '\\', hyphen: '-', minus: '-', endash: '-', emdash: '-', parenleft: '(', parenright: ')', percent: '%', at: '@', ampersand: '&', plus: '+', equal: '=', numbersign: '#', dollar: '$', asterisk: '*', quotesingle: "'", quotedbl: '"', underscore: '_', bracketleft: '[', bracketright: ']', less: '<', greater: '>', question: '?', exclam: '!', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', degree: '°', bullet: '•' };
function glyphChar(n) {
  if (GLYPH[n]) return GLYPH[n];
  if (/^[A-Za-z]$/.test(n)) return n;
  const u = /^uni([0-9A-F]{4})$/.exec(n); if (u) return String.fromCharCode(parseInt(u[1], 16));
  return null;
}
function parseCMap(t) {
  const map = new Map(); let bytes = 0;
  const hex = (h) => { let o = ''; for (let i = 0; i + 3 < h.length + 1; i += 4) o += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return o; };
  for (const cs of t.matchAll(/begincodespacerange([\s\S]*?)endcodespacerange/g)) { const f = /<([0-9a-fA-F]+)>/.exec(cs[1]); if (f) bytes = f[1].length / 2; }
  for (const b of t.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const p of b[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) map.set(parseInt(p[1], 16), hex(p[2].padEnd(Math.ceil(p[2].length / 4) * 4, '0')));
  for (const b of t.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const p of b[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
      const lo = parseInt(p[1], 16), hi = parseInt(p[2], 16);
      if (p[3][0] === '[') { const items = [...p[3].matchAll(/<([0-9a-fA-F]*)>/g)].map((x) => hex(x[1].padEnd(Math.ceil(x[1].length / 4) * 4, '0'))); for (let c = lo; c <= hi && c - lo < items.length; c++) map.set(c, items[c - lo]); }
      else { const base = p[3].slice(1, -1); const dst = parseInt(base.slice(-4) || '0', 16); const pre = hex(base.slice(0, -4).padEnd(Math.ceil(base.slice(0, -4).length / 4) * 4, '0')); for (let c = lo; c <= hi && c - lo < 65536; c++) map.set(c, pre + String.fromCharCode(dst + c - lo)); }
    }
  }
  return { map, bytes };
}
async function buildFont(doc, ref) {
  const f = doc.get(ref); if (!f) return null;
  const sub = f.Subtype && f.Subtype.name;
  const font = { sub, two: false, map: null, widths: null, first: 0, dw: 1000, cidw: null, textLayer: true };
  if (sub === 'Type0') {
    font.two = true;
    const d = doc.get(Array.isArray(f.DescendantFonts) ? f.DescendantFonts[0] : f.DescendantFonts);
    if (d) { font.dw = doc.get(d.DW) ?? 1000; font.cidw = new Map(); const W = doc.get(d.W); if (Array.isArray(W)) { for (let i = 0; i < W.length;) { const c = doc.get(W[i]); const n = doc.get(W[i + 1]); if (Array.isArray(n)) { n.forEach((w, k) => font.cidw.set(c + k, doc.get(w))); i += 2; } else { const w = doc.get(W[i + 2]); for (let k = c; k <= n && k - c < 70000; k++) font.cidw.set(k, w); i += 3; } } } }
  } else {
    font.first = doc.get(f.FirstChar) ?? 0;
    const W = doc.get(f.Widths); if (Array.isArray(W)) font.widths = W.map((w) => doc.get(w));
  }
  if (f.ToUnicode) {
    const b = await doc.data(f.ToUnicode);
    if (b) { const cm = parseCMap(td.decode(b)); font.map = cm.map; if (cm.bytes && font.two) font.two = cm.bytes === 2; }
  }
  if (!font.map) {
    if (sub === 'Type3') { font.textLayer = false; }
    else if (font.two) { font.textLayer = false; }
    else {
      font.map = new Map();
      const enc = doc.get(f.Encoding);
      const diffs = enc && !enc.name ? doc.get(enc.Differences) : null;
      if (Array.isArray(diffs)) { let c = 0; for (const x of diffs) { const v = doc.get(x); if (typeof v === 'number') c = v; else if (v && v.name) { const ch = glyphChar(v.name); if (ch) font.map.set(c, ch); c++; } } }
      font.latin = true;
    }
  } else font.latin = false;
  return font;
}

// ---------- content stream ----------
function mul(a, b) { return [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]]; }

function decodeStr(font, str) {
  let out = ''; const adv = [];
  const w = (code) => font.two ? ((font.cidw && font.cidw.get(code)) ?? font.dw) : (font.widths ? (font.widths[code - font.first] ?? 500) : 500);
  if (font.two) { for (let i = 0; i + 1 < str.length; i += 2) { const c = str.charCodeAt(i) * 256 + str.charCodeAt(i + 1); const ch = font.map ? font.map.get(c) : undefined; if (ch != null) out += ch; adv.push(w(c)); } }
  else for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i); let ch = font.map ? font.map.get(c) : undefined;
    if (ch == null && font.latin && c >= 32 && c < 127) ch = String.fromCharCode(c);
    if (ch == null && font.latin && c >= 160) ch = String.fromCharCode(c);
    if (ch != null) out += ch; adv.push(w(c));
  }
  return { text: out, width: adv.reduce((a, b) => a + b, 0) / 1000 };
}

function runContent(src, fonts, items, flags) {
  let i = 0; const st = []; let ctm = [1, 0, 0, 1, 0, 0]; let tm = [1, 0, 0, 1, 0, 0], tlm = tm; let font = null, fs = 1, tl = 0;
  const stack = [];
  const emit = (text, width) => {
    if (!text) { return; }
    const m = mul(tm, ctm); const size = Math.abs(fs * (Math.hypot(m[2], m[3]) || 1));
    items.push({ x: m[4], y: m[5], size, text, w: width * fs * Math.hypot(m[0], m[1]) });
  };
  const advance = (width) => { tm = mul([1, 0, 0, 1, width * fs, 0], tm); };
  while (i < src.length) {
    const [v, j] = parseValue(src, i); i = j;
    if (v && v.op !== undefined) {
      const op = v.op; const a = st.splice(0, st.length);
      const n = (k) => (typeof a[k] === 'number' ? a[k] : 0);
      if (op === 'q') stack.push([ctm, tm, tlm, font, fs, tl]);
      else if (op === 'Q') { const p = stack.pop(); if (p) [ctm, tm, tlm, font, fs, tl] = p; }
      else if (op === 'cm') ctm = mul([n(0), n(1), n(2), n(3), n(4), n(5)], ctm);
      else if (op === 'BT') { tm = [1, 0, 0, 1, 0, 0]; tlm = tm; }
      else if (op === 'Tf') { font = fonts[a[0] && a[0].name] || null; fs = n(1); }
      else if (op === 'TL') tl = n(0);
      else if (op === 'Td') { tlm = mul([1, 0, 0, 1, n(0), n(1)], tlm); tm = tlm; }
      else if (op === 'TD') { tl = -n(1); tlm = mul([1, 0, 0, 1, n(0), n(1)], tlm); tm = tlm; }
      else if (op === 'Tm') { tm = [n(0), n(1), n(2), n(3), n(4), n(5)]; tlm = tm; }
      else if (op === 'T*') { tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm; }
      else if (op === 'Tj' || op === "'" || op === '"') {
        if (op !== 'Tj') { tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm; }
        const s = a[a.length - 1]; if (font && s && s.str !== undefined) { if (!font.textLayer) flags.noMap = true; const r = decodeStr(font, s.str); emit(r.text, r.width); advance(r.width); }
      }
      else if (op === 'TJ') {
        const arr = a[0]; if (Array.isArray(arr) && font) {
          let text = ''; let width = 0; const sx = mul(tm, ctm);
          for (const x of arr) {
            if (x && x.str !== undefined) { if (!font.textLayer) flags.noMap = true; const r = decodeStr(font, x.str); text += r.text; width += r.width; }
            else if (typeof x === 'number') { width -= x / 1000; if (x < -200) text += ' '; }
          }
          emit(text, width); advance(width); void sx;
        }
      }
    } else st.push(v);
  }
}

function linesOf(items) {
  const lines = [];
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  for (const it of sorted) {
    const tol = Math.max(1, it.size * 0.4);
    let ln = lines.find((l) => Math.abs(l.y - it.y) <= tol);
    if (!ln) { ln = { y: it.y, runs: [] }; lines.push(ln); }
    ln.runs.push(it);
  }
  lines.sort((a, b) => b.y - a.y);
  return lines.map((l) => {
    l.runs.sort((a, b) => a.x - b.x);
    let out = ''; let end = null;
    for (const r of l.runs) {
      if (end !== null) { const gap = r.x - end; if (gap > r.size * 0.12 && !/\s$/.test(out) && !/^\s/.test(r.text)) out += gap > r.size * 1.2 ? '  ' : ' '; }
      out += r.text; end = r.x + r.w;
    }
    return out.replace(/[ \t]+$/g, '');
  }).filter((t) => t.trim());
}

/** extractPdfText(ArrayBuffer|Uint8Array) -> { text, pages, hasTextLayer, problems } */
export async function extractPdfText(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (td.decode(bytes.subarray(0, 8)).indexOf('%PDF') < 0) return { text: '', pages: 0, hasTextLayer: false, problems: ['This is not a PDF file.'] };
  const doc = await load(bytes);
  const { objs, get } = doc; const problems = doc.problems;
  if (problems.some((p) => /encrypted/.test(p))) return { text: '', pages: 0, hasTextLayer: false, problems };
  // pages in order
  const pages = [];
  let root = null; for (const [, o] of objs) { const d = o.dict; if (d && d.Type && d.Type.name === 'Catalog') { root = d; break; } }
  const walk = (node, inh, depth) => {
    const d = get(node); if (!d || depth > 40) return;
    const res = d.Resources !== undefined ? d.Resources : inh;
    if (Array.isArray(d.Kids)) d.Kids.forEach((k) => walk(k, res, depth + 1)); else pages.push({ d, res });
  };
  if (root) walk(root.Pages, null, 0);
  if (!pages.length) { for (const [, o] of [...objs].sort((a, b) => a[0] - b[0])) if (o.dict && o.dict.Type && o.dict.Type.name === 'Page') pages.push({ d: o.dict, res: o.dict.Resources }); }
  if (!pages.length) return { text: '', pages: 0, hasTextLayer: false, problems: [...problems, 'No pages were found in the PDF.'] };
  const fontCache = new Map(); const out = []; let noMap = false; const blind = []; let pn = 0;
  for (const pg of pages) {
    const res = get(pg.res) || {}; const fd = get(res.Font) || {}; const fonts = {};
    for (const [name, ref] of Object.entries(fd)) { const key = ref && ref.ref; if (key !== undefined && fontCache.has(key)) fonts[name] = fontCache.get(key); else { const f = await buildFont(doc, ref); if (key !== undefined) fontCache.set(key, f); fonts[name] = f; } }
    const cs = get(pg.d.Contents); const list = Array.isArray(cs) ? pg.d.Contents : (cs === undefined || cs === null ? [] : [pg.d.Contents]);
    let src = ''; for (const c of list) { const b = await doc.data(c); if (b) src += td.decode(b) + '\n'; }
    const items = []; const flags = {};
    runContent(src, fonts, items, flags); pn++; if (flags.noMap) { noMap = true; blind.push(pn); }
    out.push(linesOf(items).join('\n'));
  }
  const text = out.join('\n\n');
  const words = (text.match(/[A-Za-z]{3,}/g) || []).length;
  const hasTextLayer = words >= 15 && /\d/.test(text);
  if (!hasTextLayer) problems.push(noMap ? 'The PDF has no text layer: its fonts carry no text mapping (typical after Bluebeam Brewery / optimize, or when printed as shapes).' : 'No readable text was found in the PDF (it may be a scan).');
  if (hasTextLayer && blind.length) problems.push('Page' + (blind.length > 1 ? 's ' : ' ') + blind.join(', ') + ' ha' + (blind.length > 1 ? 've' : 's') + ' no readable text (fonts without a text mapping).');
  return { text, pages: pages.length, hasTextLayer, blind, problems };
}
