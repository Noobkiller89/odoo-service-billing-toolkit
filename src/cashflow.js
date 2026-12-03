// Bank cash-flow ledger helpers: stable hashing, duplicate-safe merge, bounce linking,
// service auto-detection from the bank concept, and running-balance verification.
const refKey = r => String(r ?? '').trim().replace(/^CHQ/i, '').replace(/\s+/g, '').toUpperCase();
const amountOf = t => Math.abs((t.credit || 0) + (t.debit || 0)).toFixed(2);

// Same-day identical rows (same amount/ref/direction) get an ordinal so legitimate twins survive.
export function indexRelative(txs) {
  const seen = new Map();
  return txs.map(t => {
    const k = [t.date, amountOf(t), t.credit > 0 ? 'Y' : 'N', refKey(t.reference)].join('|');
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    return { ...t, relativeIndex: n };
  });
}

export function txHash(t) {
  const key = [t.date, amountOf(t), t.credit > 0 ? 'Y' : 'N', refKey(t.reference), t.relativeIndex || 0].join('|');
  let h = 0;
  for (let i = 0; i < key.length; i++) h = ((h << 5) - h + key.charCodeAt(i)) | 0;
  return 'h_' + Math.abs(h).toString(36);
}

export function mergeTransactions(existing, imported) {
  const known = new Set(indexRelative(existing).map(txHash));
  const uniqueNew = [], duplicates = [];
  for (const t of indexRelative(imported)) (known.has(txHash(t)) ? duplicates : uniqueNew).push(t);
  return { merged: [...existing, ...uniqueNew], uniqueNew, duplicates };
}

// A returned/bounced item shows up as a later debit with the original reference. Link both rows.
export function linkBounces(txs, pattern = /DEVOLUCION|RETURNED|RECHAZ/i) {
  const out = txs.map(t => ({ ...t }));
  out.forEach((t, i) => {
    if (!(t.debit > 0) || !pattern.test(t.concept || '')) return;
    const j = out.findIndex((o, k) => k < i && !o.isBounced && o.credit === t.debit && refKey(o.reference) === refKey(t.reference));
    if (j >= 0) { out[j].isBounced = true; out[j].bounceId = t.id; out[i].isBounced = true; out[i].linkedBounceId = out[j].id; }
  });
  return out;
}

// Concept patterns -> category + service key (fictional providers).
export const DETECTION_RULES = [
  { re: /TELCO[ _-]?A|MOBILEA/i, category: 'SERVICES', service: 'TELCO_A' },
  { re: /TELCO[ _-]?B|FIBERB/i, category: 'SERVICES', service: 'TELCO_B' },
  { re: /SOC(IAL)?[ _-]?SEC|PAYROLL TAX/i, category: 'SERVICES', service: 'SOCIAL_SEC' },
  { re: /CLEAN/i, category: 'SERVICES', service: 'CLEANING' },
  { re: /LANDLINE|FIXED LINE/i, category: 'SERVICES', service: 'LANDLINE' },
  { re: /GAS[ _-]?CO|PROPANE/i, category: 'SERVICES', service: 'GAS' },
  { re: /MEMBER(SHIP)? (FEE|RENEWAL)/i, category: 'MEMBERSHIP', service: 'MEMBERSHIP' },
  { re: /CHQ|CHECK/i, category: 'CHECKS', service: null }
];

export function detectService(tx) {
  const rule = DETECTION_RULES.find(r => r.re.test(`${tx.concept || ''} ${tx.memo || ''}`));
  return rule ? { category: rule.category, service: rule.service } : { category: 'UNCLASSIFIED', service: null };
}

export function categorize(txs) {
  return txs.map(t => ({ ...t, ...detectService(t) }));
}

export function verifyBalances(txs, opening) {
  let bal = Math.round(opening * 100);
  const breaks = [];
  txs.forEach((t, i) => {
    bal += Math.round(((t.credit || 0) - (t.debit || 0)) * 100);
    if (t.balance !== undefined && t.balance !== '' && Math.round(Number(t.balance) * 100) !== bal) breaks.push({ index: i, id: t.id, expected: bal / 100, found: Number(t.balance) });
  });
  return { ok: breaks.length === 0, closing: bal / 100, breaks };
}
