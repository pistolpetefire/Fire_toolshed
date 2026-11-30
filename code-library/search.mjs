// Search the local library. node search.mjs <library-dir> <code-id> <section|text>
// Section number -> page(s); other text -> pages whose text contains it (counts, top 10).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const [dir, id, q] = process.argv.slice(2);
if (!q) { console.error('usage: node search.mjs <dir> <code-id> <section|text>'); process.exit(3); }
if (/^[A-Z]?\d{2,4}(\.\d+)*$/.test(q)) {
  const idx = JSON.parse(readFileSync(join(dir, id + '.index.json')));
  const hit = idx.filter(e => e.s === q || e.s.startsWith(q + '.'));
  hit.slice(0, 40).forEach(e => console.log(`${e.s}\tp.${e.p}\t${e.t}`));
  process.exit(hit.length ? 0 : 1);
}
const pages = readFileSync(join(dir, id + '.txt'), 'utf8').split('\f');
const ql = q.toLowerCase();
const hits = pages.map((p, i) => [i + 1, p.toLowerCase().split(ql).length - 1]).filter(h => h[1]).sort((a, b) => b[1] - a[1]).slice(0, 10);
hits.forEach(([p, n]) => console.log(`p.${p}\t${n} match(es)`));
process.exit(hits.length ? 0 : 1);
