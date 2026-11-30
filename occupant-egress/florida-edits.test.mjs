import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const F = createRequire(import.meta.url)('./assets/florida-edits.js');

test('edition suggestion switches on 12/31/2026', () => {
  assert.equal(F.suggestEdition('2026-12-30'), '2021');
  assert.equal(F.suggestEdition('2026-12-31'), '2024');
  assert.equal(F.suggestEdition(''), '2021');
});
test('assembly thresholds: new over 100, existing over 300, both editions', () => {
  for (const ed of ['2021', '2024']) {
    const at = (load) => Object.fromEntries(F.applicable({ edition: ed, group: 'assembly', load }).items.filter((i) => i.threshold).map((i) => [i.id, i.status]));
    assert.deepEqual(at(100), { '12.3.5.1': 'BELOW', '13.3.5.1': 'BELOW' });
    assert.deepEqual(at(101), { '12.3.5.1': 'TRIGGERED', '13.3.5.1': 'BELOW' });
    assert.deepEqual(at(301), { '12.3.5.1': 'TRIGGERED', '13.3.5.1': 'TRIGGERED' });
  }
});
test('occupancy-specific items only show for their groups', () => {
  const ids = (g) => F.applicable({ edition: '2024', group: g, load: 50 }).items.map((i) => i.id);
  assert.ok(ids('business').includes('6.1.14.4.7'));
  assert.ok(!ids('industrial').includes('6.1.14.4.7'));
  assert.ok(ids('residential').includes('7.5.2.3'));
  assert.ok(!ids('business').includes('12.3.5.1'));
  assert.ok(ids('industrial').includes('7.2.2.2.3.3'));
});
test('stair values and source labels', () => {
  const r = F.applicable({ edition: '2021', group: 'business', load: 10 });
  const sp = r.items.find((i) => i.id === '7.2.2.2.3.3');
  assert.equal(sp.was, '3'); assert.equal(sp.now, '5');
  assert.match(sp.source, /FFPC 8th Ed\. NFPA 101-2021/);
  assert.equal(r.edition.effective, '12/31/2023');
  assert.equal(F.applicable({ edition: '2024', group: 'business', load: 1 }).edition.ffpc, '9th');
});
