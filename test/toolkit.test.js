import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, toCsv } from '../src/csv.js';
import { amountInWordsEs } from '../src/words.js';
import { normalize, buildResolver } from '../src/mapping.js';
import { buildJournal, detectDuplicates, toOdooRows } from '../src/journal.js';

const members = [
  { login: 'acarter', full_name: 'Alice Carter' },
  { login: 'cdiaz', full_name: 'Carla Diaz Ortega' }
];

test('csv round trip with quotes and commas', () => {
  const rows = [{ a: 'x,y', b: 'say "hi"' }];
  assert.deepEqual(parseCsv(toCsv(rows, ['a', 'b'])), rows);
});

test('amount in words', () => {
  assert.equal(amountInWordsEs(0), 'CERO CON 00/100 DOLARES');
  assert.equal(amountInWordsEs(1234.56), 'MIL DOSCIENTOS TREINTA Y CUATRO CON 56/100 DOLARES');
  assert.equal(amountInWordsEs(100), 'CIEN CON 00/100 DOLARES');
  assert.equal(amountInWordsEs(21.5), 'VEINTIUN CON 50/100 DOLARES');
  assert.equal(amountInWordsEs(2000000), 'DOS MILLONES CON 00/100 DOLARES');
});

test('normalize strips accents and punctuation', () => {
  assert.equal(normalize('  Árbol,  DÍAZ '), 'arbol diaz');
});

test('resolver priority: override > login > name > fuzzy', () => {
  const r = buildResolver(members, { 'ACC-9': 'acarter' });
  assert.equal(r({ account_ref: 'ACC-9', holder_login: 'cdiaz' }).how, 'override');
  assert.equal(r({ account_ref: 'x', holder_login: 'cdiaz' }).how, 'login');
  assert.equal(r({ account_ref: 'x', holder_name: 'alice carter' }).how, 'name');
  assert.equal(r({ account_ref: 'x', holder_name: 'Carla Diaz' }).how, 'fuzzy');
  assert.equal(r({ account_ref: 'x', holder_name: 'Nobody Here' }).member, null);
});

test('duplicates are detected and kept out of the journal', () => {
  const bills = [
    { bill_id: '1', provider: 'TELCO_A', account_ref: 'A', holder_login: 'acarter', period: '2026-10', amount: '10', date: 'd' },
    { bill_id: '2', provider: 'TELCO_A', account_ref: 'A', holder_login: 'acarter', period: '2026-10', amount: '10', date: 'd' }
  ];
  assert.equal(detectDuplicates(bills).size, 2);
  const { entries, review } = buildJournal(bills, buildResolver(members));
  assert.equal(entries.length, 0);
  assert.equal(review.length, 2);
});

test('every entry balances and rows are Odoo-shaped', () => {
  const bills = [{ bill_id: '1', provider: 'CLEANING', account_ref: 'C', holder_login: 'acarter', period: '2026-10', amount: '210.10', date: '2026-10-30' }];
  const { entries } = buildJournal(bills, buildResolver(members));
  const rows = toOdooRows(entries);
  assert.equal(rows.length, 2);
  assert.equal(rows[0]['line_ids/debit'], '210.10');
  assert.equal(rows[1]['line_ids/credit'], '210.10');
  assert.equal(rows[1].ref, '');
});
