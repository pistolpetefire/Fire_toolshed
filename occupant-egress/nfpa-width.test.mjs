import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url)('./assets/egress-rules.js');
test('NFPA 101 7.3.3.2 wide stair equation', () => {
  assert.equal(R.nfpaWideStairCapacity(44), 146);          // 44 / 0.3 = 146.7, floored: the formula starts at 146.7
  assert.equal(R.nfpaWideStairCapacity(66), 248);          // 146.7 + 22 / 0.218 = 247.6
  assert.equal(R.nfpaWideStairCapacity(88), 349);          // 146.7 + 44 / 0.218 = 348.5 -> 349
  assert.ok(R.nfpaWideStairCapacity(66) > Math.floor(66 / 0.3)); // more than the straight factor (220)
});
