import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexRelative, mergeTransactions, linkBounces, detectService, verifyBalances } from '../src/cashflow.js';
import { createRegistry } from '../src/members.js';
import { runService, computeFee, decidePayer, SERVICES_CATALOG } from '../src/services.js';
import { nextVoucherNo, buildVoucher } from '../src/vouchers.js';

const registry = createRegistry(JSON.parse(readFileSync(new URL('../data/registry.json', import.meta.url), 'utf8')));
const tx = (id, date, concept, debit, credit, reference = '0') => ({ id, date, concept, debit, credit, reference });

test('merge keeps legitimate same-day twins but drops re-imported rows', () => {
  const day = [tx('a', '2026-10-01', 'X', 10, 0), tx('b', '2026-10-01', 'X', 10, 0)];
  const first = mergeTransactions([], day).merged;
  assert.equal(first.length, 2);
  const again = mergeTransactions(first, day);
  assert.equal(again.uniqueNew.length, 0);
  assert.equal(again.duplicates.length, 2);
  const third = mergeTransactions(first, [...day, tx('c', '2026-10-01', 'X', 10, 0)]);
  assert.equal(third.uniqueNew.length, 1);
});

test('bounced check links deposit and return', () => {
  const out = linkBounces([tx('d', '2026-10-02', 'DEPOSIT CHQ', 0, 250, '1001'), tx('r', '2026-10-09', 'RETURNED CHQ', 250, 0, '1001')]);
  assert.ok(out[0].isBounced && out[1].isBounced);
  assert.equal(out[1].linkedBounceId, 'd');
});

test('service auto-detection from bank concept', () => {
  assert.equal(detectService({ concept: 'LANDLINE DEBIT ACC 1' }).service, 'LANDLINE');
  assert.equal(detectService({ concept: 'who knows' }).category, 'UNCLASSIFIED');
});

test('balance chain flags a break', () => {
  const rows = [{ debit: 10, credit: 0, balance: 90, id: 'a' }, { debit: 10, credit: 0, balance: 85, id: 'b' }];
  const r = verifyBalances(rows, 100);
  assert.equal(r.ok, false);
  assert.equal(r.breaks[0].id, 'b');
});

test('fee types', () => {
  assert.equal(computeFee({ type: 'fixed', value: 1.5 }, 100), 1.5);
  assert.equal(computeFee({ type: 'percent', value: 5 }, 40), 2);
  assert.equal(computeFee({ type: 'none' }, 40), 0);
});

test('payer rules: grace period, unassigned, house vacant', () => {
  const def = SERVICES_CATALOG.LANDLINE;
  assert.equal(decidePayer(def, registry, '70011', '2026-10-01').status, 'OK');
  assert.equal(decidePayer(def, registry, '70012', '2026-06-20').status, 'OK');
  assert.equal(decidePayer(def, registry, '70012', '2026-10-01').status, 'GRACE_EXPIRED');
  assert.equal(decidePayer(def, registry, 'nope', '2026-10-01').status, 'NO_PAYER');
});

test('house bills go to the resident on that date', () => {
  assert.equal(registry.residentOf('H2', '2025-01-01').fullName, 'Ben Nguyen');
  assert.equal(registry.residentOf('H2', '2026-07-01').fullName, 'Carla Diaz Ortega');
  assert.equal(registry.residentOf('H2', '2026-06-05'), null);
});

test('cash-flow-sourced service bills only detected debits', () => {
  const cashflow = [tx('1', '2026-10-01', 'LANDLINE DEBIT ACC 70011', 18, 0), tx('2', '2026-10-01', 'GAS CO ACC 880', 12, 0)];
  const { lines, review } = runService('LANDLINE', { cashflow }, registry);
  assert.equal(lines.length, 1);
  assert.equal(review.length, 0);
});

test('voucher numbering is sequential per year and totals balance', () => {
  assert.equal(nextVoucherNo([], 2026), 'V-2026-0001');
  assert.equal(nextVoucherNo([{ voucherNo: 'V-2026-0007' }, { voucherNo: 'V-2025-0099' }], 2026), 'V-2026-0008');
  const v = buildVoucher([], { beneficiary: 'B', bank: 'X', checkNo: '1', date: '2026-01-02', madeBy: 'a', approvedBy: 'b', lines: [{ invoiceNo: 'I', detail: 'd', amount: 10.1 }, { invoiceNo: 'J', detail: 'e', amount: 20.2 }] });
  assert.equal(v.total, 30.3);
  assert.throws(() => buildVoucher([], { lines: [], date: '2026-01-01' }));
});
