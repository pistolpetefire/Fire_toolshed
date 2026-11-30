// Builds a page-level section index and a search file from LOCAL licensed code PDFs.
// Usage: node build-index.mjs <library-dir>   (library-dir holds the PDFs' pdftotext output as <id>.txt)
// The published repo keeps only manifest.json and this script. Code text never leaves the library dir.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2] || '.';
const man = JSON.parse(readFileSync(new URL('./manifest.json', import.meta.url)));
const re = /^\s{0,12}(?:\[[A-Z]{1,3}\]\s+)?(\d{2,4}(?:\.\d+){0,6}|[A-Z]\d{3}(?:\.\d+){0,4})\s+([A-Z][^\n]{2,120}?\.)(\s|$)/;
for (const c of man.codes) {
  const pages = readFileSync(join(dir, c.id + '.txt'), 'utf8').split('\f');
  const idx = [];
  pages.forEach((p, i) => {
    for (const line of p.split('\n')) {
      const m = re.exec(line);
      if (m) idx.push({ s: m[1], t: m[2].replace(/\.$/, ''), p: i + 1 });
    }
  });
  writeFileSync(join(dir, c.id + '.index.json'), JSON.stringify(idx));
  console.log(c.id, 'pages', pages.length - 1, 'sections', idx.length);
}
