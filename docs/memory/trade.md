# Trade between two players

Server: `internal/application/trade` (sessions, `lock.go`, `confirm.go`, `rules.go`), `internal/infrastructure/cache/trade_exchange.go`, `player.execute_trade`. Client: `client-web/src/game/trade.ts`, `client-web/src/ui/tradePanel.ts`.

- An offer is locked once. A second lock is refused, so nobody can swap the offer while the other side is confirming.
- A lock keeps a mark (digest) of each thing and pet. If it differs at the confirmation (a stack was split, a pet lost a skill), the trade fails and nothing moves. HP, MP and the place in the bag do not count.
- Pets: not bound, resting, no guard duty, no soul gems, no equipment. The giver gets `onDelPet`, the receiver `onAddPet`. Going back to a copy of a character is refused while one of its pets belongs to someone else.
- The first confirmation sends `onTargetConfirm` to the other side. Leaving the game stops an open trade. A trade cannot start while one of the two fights.
- `onTargetLock` carries the full data of things and `pets`, so that the client can show what is really offered.
- The second password never goes to the log.
- Things go to the first free places, which are often those the other side leaves at the same moment. `player.execute_trade` therefore first puts the things of both sides aside (`player.park_traded_items`, places below zero) and then moves them. Before 30 Dec 2026 every trade in which both sides gave a thing failed on the unique place in the bag.
- `tradeConfirm` is sent with `askPlain`, so the player reads why the server refused.
