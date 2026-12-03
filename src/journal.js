// Build Odoo-importable journal entries from provider bills.
// Account codes below are FICTIONAL examples; replace with your own chart of accounts.
export const PAYABLE = '2101.01';
export const PROVIDER_RULES = {
  TELCO_A: { expense: '5101.10', analytic: 'COMMUNICATIONS', label: 'Mobile/internet service' },
  TELCO_B: { expense: '5101.10', analytic: 'COMMUNICATIONS', label: 'Mobile/internet service' },
  SOCIAL_SEC: { expense: '5102.01', analytic: 'PAYROLL', label: 'Social security contribution' },
  CLEANING: { expense: '5103.05', analytic: 'FACILITIES', label: 'Cleaning service' }
};

const money = n => Math.round(Number(n) * 100) / 100;

export function detectDuplicates(bills) {
  const seen = new Map(), dups = new Set();
  for (const b of bills) {
    const k = [b.provider, b.account_ref, b.period].join('|');
    if (seen.has(k)) { dups.add(b.bill_id); dups.add(seen.get(k)); }
    else seen.set(k, b.bill_id);
  }
  return dups;
}

export function buildJournal(bills, resolve) {
  const dups = detectDuplicates(bills);
  const entries = [], review = [];
  for (const b of bills) {
    const rule = PROVIDER_RULES[b.provider];
    const amount = money(b.amount);
    const { member, how } = resolve(b);
    const reasons = [];
    if (!rule) reasons.push('unknown provider');
    if (!(amount > 0)) reasons.push('non-positive amount');
    if (dups.has(b.bill_id)) reasons.push('possible duplicate');
    if (!member) reasons.push('holder not matched');
    if (how === 'fuzzy') reasons.push('fuzzy match, confirm');
    if (reasons.length && !(reasons.length === 1 && how === 'fuzzy')) { review.push({ ...b, reasons: reasons.join('; ') }); continue; }
    if (reasons.length) review.push({ ...b, reasons: reasons.join('; ') });
    const who = member.full_name;
    entries.push({
      ref: `${b.provider}-${b.period}-${b.bill_id}`, date: b.date, journal: 'Vendor Bills',
      lines: [
        { account: rule.expense, name: `${rule.label} - ${who}`, debit: amount, credit: 0, analytic: rule.analytic },
        { account: PAYABLE, name: `${b.provider} ${b.period}`, debit: 0, credit: amount, analytic: '' }
      ]
    });
  }
  for (const e of entries) {
    const d = money(e.lines.reduce((s, l) => s + l.debit, 0)), c = money(e.lines.reduce((s, l) => s + l.credit, 0));
    if (d !== c) throw new Error(`unbalanced entry ${e.ref}: ${d} != ${c}`);
  }
  return { entries, review };
}

export const ODOO_COLUMNS = ['ref', 'date', 'journal_id', 'line_ids/account_id', 'line_ids/name', 'line_ids/debit', 'line_ids/credit', 'line_ids/analytic'];

export function toOdooRows(entries) {
  const rows = [];
  for (const e of entries) {
    e.lines.forEach((l, i) => rows.push({
      ref: i === 0 ? e.ref : '', date: i === 0 ? e.date : '', journal_id: i === 0 ? e.journal : '',
      'line_ids/account_id': l.account, 'line_ids/name': l.name, 'line_ids/debit': l.debit.toFixed(2),
      'line_ids/credit': l.credit.toFixed(2), 'line_ids/analytic': l.analytic
    }));
  }
  return rows;
}
