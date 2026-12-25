// Emberline (games/emberline): files are wired up, scripts parse, and both menus link to it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { Script } from 'node:vm'

const read = (p) => readFileSync(new URL(`../games/${p}`, import.meta.url), 'utf8')

test('every script the page loads exists and parses', () => {
  const html = read('emberline/index.html')
  const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1])
  assert.deepEqual(srcs, ['../../shared/print-clean.js', 'gfx.js', 'audio.js', 'game.js'])
  for (const src of srcs) {
    assert.ok(existsSync(new URL(src, new URL('../games/emberline/index.html', import.meta.url))), src)
  }
  for (const src of srcs.slice(1)) new Script(read(`emberline/${src}`), { filename: src })
})

test('every element the game looks up by id is on the page', () => {
  const html = read('emberline/index.html')
  const ids = [...read('emberline/game.js').matchAll(/\$\('([a-z]+)'\)/g)].map((m) => m[1])
  for (const id of new Set(ids)) assert.ok(html.includes(`id="${id}"`), id)
})

test('console cartridge and games page link to the game', () => {
  assert.match(read('console/index.html'), /href: "\.\.\/emberline\/\?v=1"/)
  assert.match(read('index.html'), /href="\.\/emberline\/\?v=1"/)
})
