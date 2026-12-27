// Expected flows typed from NFPA 14-2019 7.10.1.1 and NFPA 14-2024 10.6.1.1 as read on NFPA LiNK 12/27/2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url)('./standpipe-rules.js');
const f = (o) => R.demand({ cls: 'I', sprinklered: true, ...o }).flow;
test('both editions: 500 + 250 per additional standpipe, cap 1000 sprinklered / 1250 not', () => {
  for (const edition of ['2019', '2024']) {
    assert.equal(f({ edition, n: 1 }), 500);
    assert.equal(f({ edition, n: 2 }), 750);
    assert.equal(f({ edition, n: 3 }), 1000);
    assert.equal(f({ edition, n: 5 }), 1000);
    assert.equal(f({ edition, n: 4, sprinklered: false }), 1250);
    assert.equal(f({ edition, n: 6, sprinklered: false }), 1250);
  }
});
test('horizontal standpipe with 3+ connections: 750 gpm first', () => {
  assert.equal(f({ edition: '2024', n: 1, horizontal3: true }), 750);
  assert.equal(f({ edition: '2019', n: 2, horizontal3: true }), 1000);
});
test('over 80,000 sq ft per floor, not sprinklered: second standpipe 500, third 250', () => {
  assert.equal(f({ edition: '2024', n: 2, over80k: true, sprinklered: false }), 1000);
  assert.equal(f({ edition: '2024', n: 3, over80k: true, sprinklered: false }), 1250);
  assert.equal(f({ edition: '2019', n: 2, over80k: true, sprinklered: true }), 750); // sprinklered: normal 250
});
test('Class II 100 gpm at 65 psi; Class I residual 100 psi; citations by edition', () => {
  const c2 = R.demand({ edition: '2024', cls: 'II', n: 3 });
  assert.equal(c2.flow, 100); assert.equal(c2.residual, 65); assert.match(c2.flowNote, /10\.6\.2\.1\.1/);
  const a = R.demand({ edition: '2019', cls: 'I', n: 1, sprinklered: true });
  assert.equal(a.residual, 100); assert.match(a.residualNote, /NFPA 14-2019 7\.8\.1/);
  assert.match(R.demand({ edition: '2024', cls: 'III', n: 1 }).residualNote, /NFPA 14-2024 10\.2\.6\.1/);
  assert.doesNotMatch(JSON.stringify(R.SEC), /complies/i);
});
test('edition suggestion switches on 12/31/2026; garage note cites 42.8.3.5.2', () => {
  assert.equal(R.suggestEdition('2026-12-30'), '2019');
  assert.equal(R.suggestEdition('2026-12-31'), '2024');
  assert.match(R.GARAGE_NOTE, /42\.8\.3\.5\.2/);
});
