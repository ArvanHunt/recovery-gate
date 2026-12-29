import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, canExecute } from '../src/gate.js';
import { scenarios } from '../src/scenarios.js';

for (const s of scenarios) test(s.name, () => assert.equal(evaluate(s.evidence).verdict, s.expect));

const good = scenarios[0].evidence;
const verdict = (change) => evaluate({ ...good, ...change }).verdict;

test('a null metric is not zero', () =>
  assert.equal(verdict({ samples: good.samples.map((s) => ({ ...s, errorRate: null })) }), 'UNVERIFIED'));
test('readings from before the fix do not count', () =>
  assert.equal(verdict({ receipt: { ...good.receipt, finishedAt: 800 } }), 'UNVERIFIED'));
test('a gap restarts the healthy window', () =>
  assert.equal(verdict({ samples: good.samples.filter((s) => s.at < 300 || s.at > 480) }), 'UNVERIFIED'));
test('a different target does not count', () =>
  assert.equal(verdict({ receipt: { ...good.receipt, target: 'shop/cart' } }), 'UNVERIFIED'));
test('a run after expiry does not count', () =>
  assert.equal(verdict({ approval: { ...good.approval, expiresAt: 30 } }), 'UNVERIFIED'));
test('an incomplete policy never resolves', () => assert.equal(verdict({ policy: {} }), 'UNVERIFIED'));

test('execution gate', () => {
  const ok = { approval: good.approval, currentRevision: 'rev-14', now: 10 };
  assert.equal(canExecute(ok).allowed, true);
  assert.equal(canExecute({ ...ok, currentRevision: 'rev-15' }).allowed, false);
  assert.equal(canExecute({ ...ok, now: 900 }).allowed, false);
  assert.equal(canExecute({ ...ok, receipt: { status: 'unknown' } }).allowed, false);
  assert.equal(canExecute({ ...ok, receipt: good.receipt }).allowed, false);
});
