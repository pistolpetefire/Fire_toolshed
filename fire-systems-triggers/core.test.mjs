import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, questions } from './core.mjs';

test('questions asks group-specific fields', () => {
  const q = questions([{ group: 'B' }]);
  assert.ok(q.fireArea[0].keys.length > 0);
});

test('evaluate returns areas', () => {
  const out = evaluate({ fireAreas: [{ name: 'Test', group: 'B' }] });
  assert.equal(out.ok, true);
  assert.ok(out.areas.length);
});
