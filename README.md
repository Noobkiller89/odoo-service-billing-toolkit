# odoo-service-billing-toolkit

Turn monthly service bills (telecom, utilities, social security, cleaning) into **Odoo-ready journal-entry imports**: member mapping, duplicate detection, a review queue for anything uncertain, and amount-in-words for printing checks.

> **Reference implementation with 100% synthetic data.** All names, accounts and amounts in `data/` are fictional. It illustrates an approach I used when adapting Odoo for a non-profit association's accounting; it is not that system and contains none of its data.

Zero dependencies. Node.js >= 18.

## What it does

| Step | Module | Behavior |
|---|---|---|
| Parse | `src/csv.js` | Small RFC-4180 CSV reader/writer |
| Map holder to member | `src/mapping.js` | Priority: manual override > login > exact name > fuzzy (needs >= 2 shared name tokens, no ties) |
| Build entries | `src/journal.js` | Per-provider rules (expense account, analytic account), payable credit, **every entry checked to balance** |
| Safety net | `src/journal.js` | Duplicates (same provider + account + period), unknown providers, unmatched holders and fuzzy matches go to a review file, never silently posted |
| Checks | `src/words.js` | `1234.56` -> `MIL DOSCIENTOS TREINTA Y CUATRO CON 56/100 DOLARES` |

## Accounting-system modules (also synthetic)

| Module | What it demonstrates |
|---|---|
| `src/cashflow.js` | Bank ledger: stable per-row hash (same-day twins survive, re-imports are dropped), bounced-check linking, **service auto-detection from the bank concept**, running-balance verification |
| `src/services.js` | One **common service engine** + a catalog: each service only declares where cost comes from (provider invoice *or* bank debits), who pays, the fee (fixed / percent / none) and its accounts. Grace months after a member leaves; anything unassigned goes to review |
| `src/members.js` | Members and properties with dated residence history; bills resolve to the personal account owner or to the resident of the house on that date |
| `src/vouchers.js` | Payment vouchers: sequential per-year numbering, totals, amount in words, printable text |
| `src/socialsec.js` | Social-security (IESS-style) debit classification per employer: contributions, reserve funds, loans, adjustments; monthly ledger by member |
| `src/severance.js` | Illustrative severance calculator (13th/14th salary, vacations, notice, dismissal) — teaching model, not legal advice |

## Run

```
npm run demo          # bills -> Odoo journal import (+ review file)
npm run demo:cashflow # bank ledger -> detected services -> payer decision -> voucher
npm test              # 19 tests, node:test
```

Demo output on the sample data: 8 bills -> 5 entries posted, 5 rows in the review file (2 possible duplicates, 2 fuzzy matches to confirm, 1 unknown holder).

## Adapting it

Edit `PROVIDER_RULES` and `PAYABLE` in `src/journal.js` to your chart of accounts (the codes shown are made up), and map your own bill export columns to `bill_id, provider, account_ref, holder_login, holder_name, period, amount, date`. Import the generated CSV through Odoo's *Import records* on Journal Entries.

## Why review queues

Accounting imports fail quietly when a wrong match is posted. The toolkit prefers to stop and ask: anything not matched exactly is listed with the reason so a human decides.

## License

MIT
