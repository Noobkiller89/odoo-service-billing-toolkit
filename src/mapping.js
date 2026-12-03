// Map a bill's holder (login or free-text name) to a member record.
// Priority: manual override > login > exact normalized name > fuzzy (>= 2 shared name tokens).
export function normalize(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function buildResolver(members, overrides = {}) {
  const byLogin = new Map(members.map(m => [normalize(m.login), m]));
  const byName = new Map(members.map(m => [normalize(m.full_name), m]));
  const tokens = members.map(m => ({ m, t: new Set(normalize(m.full_name).split(' ').filter(x => x.length > 2)) }));
  return function resolve(bill) {
    const key = normalize(bill.holder_login || bill.holder_name);
    if (overrides[bill.account_ref]) return { member: byLogin.get(normalize(overrides[bill.account_ref])) ?? null, how: 'override' };
    if (byLogin.has(key)) return { member: byLogin.get(key), how: 'login' };
    if (byName.has(key)) return { member: byName.get(key), how: 'name' };
    const q = new Set(key.split(' ').filter(x => x.length > 2));
    let best = null, bestScore = 0, tie = false;
    for (const { m, t } of tokens) {
      const score = [...q].filter(x => t.has(x)).length;
      if (score > bestScore) { best = m; bestScore = score; tie = false; }
      else if (score === bestScore && score > 0) tie = true;
    }
    if (best && bestScore >= 2 && !tie) return { member: best, how: 'fuzzy' };
    return { member: null, how: 'none' };
  };
}
