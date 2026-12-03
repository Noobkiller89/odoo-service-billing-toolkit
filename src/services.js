// Common service engine: one catalog entry per service, one shared pipeline.
// A service only declares (1) where cost comes from, (2) who pays, (3) the fee, (4) the accounts.
import { detectService } from './cashflow.js';

export const SERVICES_CATALOG = {
  TELCO_A: { name: 'Mobile service A', source: 'INVOICE', accountField: 'telcoAAccount', income: '4102.01', fee: { type: 'none' } },
  TELCO_B: { name: 'Fiber internet B', source: 'INVOICE', accountField: 'telcoBLogin', income: '4102.02', fee: { type: 'percent', value: 5 } },
  GAS: { name: 'Gas supply', source: 'INVOICE', accountField: 'gasAccount', income: '4102.03', fee: { type: 'fixed', value: 1.5 } },
  // Cost enters through the BANK: automatic debits in the cash flow, not an uploaded invoice.
  LANDLINE: { name: 'Landline (bank debit)', source: 'CASHFLOW', accountField: 'landlineAccount', income: '4102.05', fee: { type: 'none' }, graceMonths: 2, cashflowService: 'LANDLINE' }
};

const round2 = n => Math.round(n * 100) / 100;

export function computeFee(fee, base) {
  switch (fee.type) {
    case 'fixed': return round2(fee.value);
    case 'percent': return round2(base * fee.value / 100);
    default: return 0;
  }
}

// Decide who pays for a cost line on a date. Departed members stay billable for `graceMonths`,
// after that the cost is flagged instead of being silently billed to someone who left.
export function decidePayer(def, registry, ref, date) {
  const { member, via, house } = registry.byServiceAccount(def.accountField, ref, date);
  if (!member) return { status: 'NO_PAYER', reason: via === 'house' ? 'house vacant' : 'account not assigned' };
  const gone = registry.monthsSinceEnd(member, date);
  if (gone !== null && gone > (def.graceMonths ?? 0)) return { status: 'GRACE_EXPIRED', member, reason: `left ${gone} months ago (grace ${def.graceMonths ?? 0})` };
  return { status: 'OK', member, via, house };
}

// Invoice-sourced services: rows from the provider's invoice file.
// Cash-flow-sourced services: debits auto-detected in the bank ledger.
export function runService(key, input, registry) {
  const def = SERVICES_CATALOG[key];
  if (!def) throw new Error('unknown service ' + key);
  const rows = def.source === 'CASHFLOW'
    ? input.cashflow.filter(t => t.debit > 0 && detectService(t).service === def.cashflowService)
        .map(t => ({ ref: (t.concept.match(/\b(\d{4,})\b/) || [])[1] ?? '', base: t.debit, date: t.date, origin: t.id }))
    : input.invoices.filter(r => r.service === key).map(r => ({ ref: r.account_ref, base: Number(r.amount), date: r.date, origin: r.bill_id }));
  const lines = [], review = [];
  for (const r of rows) {
    const p = decidePayer(def, registry, r.ref, r.date);
    if (p.status !== 'OK') { review.push({ service: key, origin: r.origin, ref: r.ref, amount: r.base, ...p, member: p.member?.fullName }); continue; }
    const fee = computeFee(def.fee, r.base);
    lines.push({ service: key, origin: r.origin, member: p.member.fullName, jurisdiction: p.member.jurisdiction, income: def.income, base: r.base, fee, total: round2(r.base + fee), date: r.date });
  }
  return { lines, review };
}
