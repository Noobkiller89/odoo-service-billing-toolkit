// End-to-end demo on synthetic data: bank ledger -> checks -> service auto-detection -> payer decision -> voucher.
import { readFileSync } from 'node:fs';
import { parseCsv } from './csv.js';
import { indexRelative, linkBounces, categorize, verifyBalances } from './cashflow.js';
import { createRegistry } from './members.js';
import { runService } from './services.js';
import { buildVoucher, renderVoucherText } from './vouchers.js';

const num = v => Number(v || 0);
const raw = parseCsv(readFileSync('data/bank_statement.csv', 'utf8')).map(r => ({ ...r, debit: num(r.debit), credit: num(r.credit), balance: num(r.balance) }));
const ledger = categorize(linkBounces(indexRelative(raw)));
const registry = createRegistry(JSON.parse(readFileSync('data/registry.json', 'utf8')));

const check = verifyBalances(ledger, 5000);
console.log(`ledger rows: ${ledger.length} | balance chain ok: ${check.ok} | closing: ${check.closing}`);
console.log('bounced pairs:', ledger.filter(t => t.isBounced).map(t => t.id).join(', '));
console.log('unclassified:', ledger.filter(t => t.category === 'UNCLASSIFIED').map(t => t.id).join(', '));

const { lines, review } = runService('LANDLINE', { cashflow: ledger }, registry);
console.log('\nLANDLINE billed:'); lines.forEach(l => console.log(`  ${l.origin} -> ${l.member} (${l.jurisdiction}) ${l.total.toFixed(2)}`));
console.log('LANDLINE needs review:'); review.forEach(r => console.log(`  ${r.origin} ref ${r.ref}: ${r.status} - ${r.reason}`));

const voucher = buildVoucher([], {
  beneficiary: 'Example Telecom Co.', bank: 'EXAMPLE BANK', checkNo: '000123', date: '2026-10-31', madeBy: 'Accountant', approvedBy: 'Manager',
  lines: lines.map(l => ({ invoiceNo: l.origin, detail: `Landline - ${l.member}`, amount: l.total }))
});
console.log('\n' + renderVoucherText(voucher));
