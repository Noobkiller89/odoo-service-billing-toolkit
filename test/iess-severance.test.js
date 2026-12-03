import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDebit, classifyAll, monthlyLedger } from '../src/socialsec.js';
import { calcSeverance } from '../src/severance.js';

const registry = { E1: { member: 'Alice Carter', employee: 'Example Employee', expected: { 'F. RESERVA': [41.65], PRESTAMO: [50.39] } } };

test('debit classified by the expected amounts of its employer', () => {
  assert.equal(classifyDebit({ employerId: 'E1', amount: 41.65 }, registry).type, 'F. RESERVA');
  assert.equal(classifyDebit({ employerId: 'E1', amount: 50.4 }, registry).type, 'PRESTAMO');
  assert.equal(classifyDebit({ employerId: 'E1', amount: 120 }, registry).type, 'APORTES');
});

test('unknown employer is flagged, not guessed', () => {
  const r = classifyDebit({ employerId: 'X', amount: 10 }, registry);
  assert.equal(r.type, 'UNKNOWN');
  assert.ok(r.flag);
});

test('monthly ledger groups by member and type', () => {
  const rows = monthlyLedger(classifyAll([{ employerId: 'E1', amount: 100 }, { employerId: 'E1', amount: 41.65 }, { employerId: 'X', amount: 5 }], registry));
  const a = rows.find(r => r.member === 'Alice Carter');
  assert.equal(a.APORTES, 100); assert.equal(a['F. RESERVA'], 41.65); assert.equal(a.total, 141.65);
  assert.equal(rows.find(r => r.member === '(unassigned)').UNKNOWN, 5);
});

test('severance: voluntary leave has no dismissal pay; dismissal adds it', () => {
  const base = { startDate: '2024-01-01', endDate: '2026-06-30', baseSalary: 500 };
  const v = calcSeverance(base);
  assert.equal(v.desahucio, 0); assert.equal(v.despidoIntempestivo, 0);
  const d = calcSeverance({ ...base, cause: 'DESPIDO_INTEMPESTIVO' });
  assert.equal(d.despidoIntempestivo, 1500);
  assert.ok(d.totalToPay > v.totalToPay);
  assert.equal(calcSeverance({ ...base, loans: 50 }).totalDeductions, 50);
  assert.throws(() => calcSeverance({ ...base, endDate: '2023-01-01' }));
});
