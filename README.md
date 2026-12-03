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

## Run

```
npm run demo      # reads data/*.csv, writes out/odoo_journal_import.csv + _review.csv
npm test          # 6 tests, node:test
```

Demo output on the sample data: 8 bills -> 5 entries posted, 5 rows in the review file (2 possible duplicates, 2 fuzzy matches to confirm, 1 unknown holder).

## Adapting it

Edit `PROVIDER_RULES` and `PAYABLE` in `src/journal.js` to your chart of accounts (the codes shown are made up), and map your own bill export columns to `bill_id, provider, account_ref, holder_login, holder_name, period, amount, date`. Import the generated CSV through Odoo's *Import records* on Journal Entries.

## Why review queues

Accounting imports fail quietly when a wrong match is posted. The toolkit prefers to stop and ask: anything not matched exactly is listed with the reason so a human decides.

## License

MIT
