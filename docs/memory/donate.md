# Donate, coin, milestone gifts, donate shop

Built on 25 Dec 2026 from prompt 3 of `docs/plans/2026-12-25_02_ADMIN_DASHBOARD_PROMPTS.md`. **Switched off** (`gm_settings.donate_enabled` = false). No payment gateway: the owner adds donate by hand. Do not take real money before the rights to the game are confirmed.

## What is what (decided by Phan)

- 1,000,000 VND = 1,000 donate + 10,000 coin. 10,000 coin = 100,000 gold. The numbers live in `public.donate_rates()`; `dashboard/src/lib/donate.ts` repeats them only for the preview.
- **Donate** is spent in its own shop. **Coin** is exchanged for gold. **Milestones** count coin that was exchanged, not money received.
- All balances belong to the account (`public.donate_accounts`), not the character.

## Rules in the database

- Every change is one function that locks the account row first, moves the balance through `public.move_donate` and writes `public.donate_ledger`. The ledger refuses update, delete and truncate.
- Once only: an order by its transaction code (any letter case), an exchange and a purchase by account and request id, a milestone by account, a reversal by order.
- Reversing an order takes back what is left. What was already spent becomes `donate_owed` / `coin_owed`, and the next order pays it first. The exchanged total and claimed gifts are not taken back.
- `public.donate_mismatches()` compares the balances with the ledger, and with the orders, exchanges and purchases themselves. The report page shows it.
- Players: `player.exchange_coin`, `player.buy_donate_good`, `player.claim_coin_milestone`, `player.donate_state`, `player.donate_history`. The game server cannot add donate. The three player functions run as `security definer`; the game server role can call them but cannot write the donate tables or call `move_donate`. The last line of the first migration revokes that right by hand: `supabase db diff` leaves out a revoke from `game_server`, which gets every new function by default.

## Admin pages

Group "Donate": add and reverse (owner), milestones and shop (operator), report (operator). While two-step sign-in is off (only possible in development), only the channel "Thử nghiệm" is accepted; test orders are not counted as income. The switch can only be changed on the page "Thêm donate".

A milestone without a gift cannot be switched on. No gift and no price was invented: Phan fills them in.

## Calls for the client

Numbers are AMF numbers. The three calls that change something, and `donateState`, answer `{ok, message, state}`; `state` is null only when it could not be read. `message` is ready to show.

| Call | Arguments | Notes |
| --- | --- | --- |
| `donateState` | none | |
| `gg` | coin, 0, request (optional here, required for `donateBuy`) | the original command of the exchange window; pushes `onAddMoney(characterId, "gold", added, newTotal)` first |
| `donateBuy` | goodId, quantity (1 to 99), price of one, request | pushes `onAddCharactorSlot(item)` for each stack |
| `donateGift` | milestoneId | the gift arrives by mail, pushed as `onAddMail` |
| `donateHistory` | none | array of `{asset: "donate" or "coin", amount, balance, reason: "order", "reverse", "exchange" or "purchase", date}`, newest first, 50 rows |

- `request` is a text of 8 to 64 characters made once per press of the button, for example `crypto.randomUUID()`. Send the same one again after a lost connection: it is carried out once, the answer is still ok.
- `state`: `{enabled, goldPerCoin, donate, coin, exchanged, milestones: [{id, coin, name, money, gold, items: [{itemType, itemId, count, bound}], claimed}], goods: [{id, itemType, itemId, count, bound, price, limit, bought, endsAt}]}`. `itemType` is 19 for equipment and 29 for items. `limit` 0 means no limit. `endsAt` is in milliseconds, 0 means no end. When switched off, `enabled` is false and the rest is empty.
- Exchange, purchase, milestone and history have a rate limit of 1.1 s each.
- Nothing is pushed when an admin adds donate: read the state when the window opens.

## Limits known

- If the database accepts an exchange but its answer is lost on the way to the server, the gold is not in the server's memory, and the next save of the character can overwrite it. All grants through `PlayerCache.Grant` (mail too) share this. `coin_exchanges` and the ledger show what should have been given.
- Going back to a copy of a character (`character-snapshots.md`) also takes back gold from coin and goods bought after the copy. The coin and donate are not returned; the page says so.
- The admin page accepts every item of the data. The game server refuses items of closed features (`item.IsUnfinished`): such a good or gift shows "Hệ thống đang bận" and is written to the server log.
- A gift that fills more than 20 places of the bag is refused at the claim and stays claimable; the server log names it.
- The original also gave bonus points for each exchange. Not built: Phan did not ask for it.

## Tests

`donate_repository_test.go`: the whole way, debt, switch off; with `MCGAME_TEST_SCRATCH_DB_URL` also 50 equal calls at once for order, exchange, purchase and milestone, 50 different exchanges that together exceed the balance, and a failure forced at 11 steps with equal totals before and after. Not tried yet in the running game.
