// Payment vouchers: sequential numbering per year, totals, amount in words, printable text.
import { amountInWordsEs } from './words.js';

export function nextVoucherNo(existing, year, prefix = 'V') {
  const re = new RegExp(`^${prefix}-${year}-(\\d{4})$`);
  const max = existing.reduce((m, v) => { const x = re.exec(v.voucherNo || ''); return x ? Math.max(m, Number(x[1])) : m; }, 0);
  return `${prefix}-${year}-${String(max + 1).padStart(4, '0')}`;
}

export function buildVoucher(existing, { beneficiary, lines, bank, checkNo, date, madeBy, approvedBy }) {
  if (!lines?.length) throw new Error('voucher needs at least one line');
  const total = Math.round(lines.reduce((s, l) => s + Number(l.amount), 0) * 100) / 100;
  if (!(total > 0)) throw new Error('voucher total must be positive');
  return { voucherNo: nextVoucherNo(existing, date.slice(0, 4)), beneficiary, lines, bank, checkNo, date, madeBy, approvedBy, total, inWords: amountInWordsEs(total) };
}

export function renderVoucherText(v) {
  const rows = v.lines.map(l => `  ${l.invoiceNo.padEnd(12)} ${l.detail.padEnd(34)} ${Number(l.amount).toFixed(2).padStart(10)}`);
  return [`VOUCHER ${v.voucherNo}            ${v.date}`, `Pay to: ${v.beneficiary}`, `Bank: ${v.bank}   Check: ${v.checkNo}`, '', ...rows,
    `  ${''.padEnd(47)}${'-'.repeat(10)}`, `  TOTAL${v.total.toFixed(2).padStart(52)}`, `  ${v.inWords}`, '', `Made by: ${v.madeBy}    Approved by: ${v.approvedBy}`].join('\n');
}
