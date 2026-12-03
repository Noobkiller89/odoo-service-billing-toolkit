// Social-security (IESS-style) bank debits: classify each debit as contributions, reserve funds, loan or adjustment,
// per employer id, using the expected amounts registered for that employer. Unknown amounts default to contributions
// and are flagged when the employer id is not registered.
export const TYPES = ['APORTES', 'F. RESERVA', 'PRESTAMO', 'AJUSTE'];

// registry: { employerId: { member: 'Alice Carter', employee: 'Example Employee', expected: { 'F. RESERVA': [41.65], PRESTAMO: [50.39] } } }
export function classifyDebit({ employerId, amount }, registry, tolerance = 0.1) {
  const e = registry[employerId];
  if (!e) return { type: 'UNKNOWN', member: null, flag: 'employer id not registered' };
  for (const t of TYPES) {
    if ((e.expected?.[t] || []).some(v => Math.abs(v - amount) < tolerance)) return { type: t, member: e.member, employee: e.employee, flag: null };
  }
  return { type: 'APORTES', member: e.member, employee: e.employee, flag: null };
}

export function classifyAll(debits, registry) {
  return debits.map(d => ({ ...d, ...classifyDebit(d, registry) }));
}

// Group by member and type for the monthly ledger.
export function monthlyLedger(classified) {
  const out = new Map();
  for (const c of classified) {
    const key = c.member ?? '(unassigned)';
    const row = out.get(key) ?? { member: key, APORTES: 0, 'F. RESERVA': 0, PRESTAMO: 0, AJUSTE: 0, UNKNOWN: 0, total: 0 };
    row[c.type] = Math.round((row[c.type] + c.amount) * 100) / 100;
    row.total = Math.round((row.total + c.amount) * 100) / 100;
    out.set(key, row);
  }
  return [...out.values()];
}
