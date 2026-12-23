---
name: asset-safety
description: "Rules for any server code that creates, spends or moves currency or items: trade, mail, gift codes, shop, rewards, auction, payments."
user-invocable: false
---

# Moving currency and items safely

1. **One transaction.** Balance change, item change, ledger row and status change commit together, in one schema-qualified Postgres function. Update the in-memory cache after the commit, never before.
2. **Exactly once.** Every grant has a unique reference (`mail:<id>`, `order:<id>`, `gift:<code>:<character>`) held by a unique constraint. A repeat returns the first result, not an error and not a second grant.
3. **Spend, then grant.** Check and deduct in the same statement (`where balance >= cost`). No separate read then write.
4. **Fixed lock order.** When two characters are involved, lock rows by ascending character id.
5. **Write through.** Trades, gold spending, paid rewards and codes go straight to the database, not the 60-second write-behind. The cached character must not later overwrite the new balance.
6. **Trust nothing from the client.** Reject negative, zero, fractional, NaN and oversized amounts; check ownership, bind state and free bag slots on the server.
7. **Ledger is append-only:** character, asset, signed amount, balance after, reason, reference, time. Correct with a new row.

## Tests every such feature needs

- 50 concurrent identical calls grant once.
- Total currency and items are the same before and after, with a failure injected at each step.
- Two opposite transfers at once do not deadlock.
- `go test -race` on the package.
