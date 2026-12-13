import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
const dir = new URL('./.found/', import.meta.url)
const all = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))).filter((r) => r.list.length)
all.sort((a, b) => a.key.localeCompare(b.key))
writeFileSync(new URL('./known-issues.json', import.meta.url), JSON.stringify(Object.fromEntries(all.map((r) => [r.key, r.list])), null, 2) + '\n')
