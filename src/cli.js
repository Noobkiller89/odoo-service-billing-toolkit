#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseCsv, toCsv } from './csv.js';
import { buildResolver } from './mapping.js';
import { buildJournal, toOdooRows, ODOO_COLUMNS } from './journal.js';
import { amountInWordsEs } from './words.js';

const [billsPath, membersPath, outPath] = process.argv.slice(2);
if (!billsPath || !membersPath || !outPath) {
  console.error('usage: node src/cli.js <bills.csv> <members.csv> <out.csv>');
  process.exit(1);
}
const bills = parseCsv(readFileSync(billsPath, 'utf8'));
const members = parseCsv(readFileSync(membersPath, 'utf8'));
const { entries, review } = buildJournal(bills, buildResolver(members));

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, toCsv(toOdooRows(entries), ODOO_COLUMNS));
const reviewPath = outPath.replace(/\.csv$/, '_review.csv');
writeFileSync(reviewPath, toCsv(review, [...Object.keys(bills[0] ?? {}), 'reasons']));

const total = entries.reduce((s, e) => s + e.lines[0].debit, 0);
console.log(`bills: ${bills.length} | entries: ${entries.length} | needs review: ${review.length}`);
console.log(`total posted: ${total.toFixed(2)} (${amountInWordsEs(total)})`);
console.log(`import file: ${outPath}\nreview file: ${reviewPath}`);
