// Moonstead (games/moonstead): wiring, menu links and the game rules.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { Script, createContext } from 'node:vm'

const read = (p) => readFileSync(new URL(`../games/${p}`, import.meta.url), 'utf8')
const load = () => { const g = createContext({ Math, Date }); new Script(read('moonstead/sim.js')).runInContext(g); return g.SIM }

test('the page loads files that exist and parse, and needs no outside host', () => {
  const html = read('moonstead/index.html')
  const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1])
  assert.deepEqual(srcs, ['../../shared/print-clean.js', 'three.min.js', 'sim.js', 'scene.js', 'game.js'])
  for (const f of [...srcs, 'style.css', 'saira-500.woff2', 'saira-700.woff2']) assert.ok(existsSync(new URL(f, new URL('../games/moonstead/index.html', import.meta.url))), f)
  for (const f of ['sim.js', 'scene.js', 'game.js']) new Script(read(`moonstead/${f}`))
  assert.doesNotMatch(html + read('moonstead/style.css'), /https?:\/\//)
  for (const [, id] of read('moonstead/game.js').matchAll(/\$\('([a-z]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id)
})

test('console cartridge and games page link to the game', () => {
  assert.match(read('console/index.html'), /href: "\.\.\/moonstead\/\?v=1"/)
  assert.match(read('index.html'), /href="\.\/moonstead\/\?v=1"/)
})

test('building spends metal and follows placement rules', () => {
  const S = load(), s = S.create(1)
  assert.equal(S.build(s, 'solar', S.at(s, 1, 0)), '')
  assert.equal(s.res.metal, 105) // 130 start - 25 cost
  assert.ok(S.canBuild(s, 'solar', S.at(s, 1, 0)))
  assert.ok(S.canBuild(s, 'drill', S.at(s, 0, 1)), 'drill needs ice')
  assert.ok(S.canBuild(s, 'solar', S.at(s, 5, 0)), 'too far')
})

test('solar is dark at night and a second hit destroys a module', () => {
  const S = load(), s = S.create(2)
  S.build(s, 'solar', S.at(s, 1, 0))
  assert.equal(S.rates(s).gen, 9) // lander 3 + solar 6
  s.t = S.DAY + 1
  assert.equal(S.rates(s).gen, 3)
  const hit = () => { s.meteors = [{ q: 1, r: 0, left: .01, fall: 1, dx: 0 }]; S.step(s, .02) }
  hit(); assert.equal(S.at(s, 1, 0).hp, .5)
  hit(); assert.equal(S.at(s, 1, 0).b, null)
})

test('an untended base is eventually abandoned', () => {
  const S = load(), s = S.create(3)
  for (let i = 0; i < 20000 && !s.over; i++) S.step(s, .1)
  assert.ok(s.over)
})
