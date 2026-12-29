# Raising by itself within a sum of gold ("Thăng tự động")

Asked for by Phan on 29 Dec 2026. Not in the original. The player types a sum of gold, and the game raises again and again until the sum is used, the chosen level or the highest level is reached, or a condition is no longer met.

## How it works

- `internal/application/autorise/run.go`: the run. A try starts only when its whole price still fits in what is left of the sum. The price is read anew before every try.
- `internal/presentation/rtmp/handlers/autorise/`: the calls `autoRiseLook`, `autoRiseStart`, `autoRiseNext`, `autoRiseStop`. The contract stands at the top of `handler.go`.
- Every try is the same call a single press sends, through `RPCDispatcher.Nested`. So odds, price, tasks and news are those of a press.
- The sum lives on the server, tied to the connection. The client asks for part after part, so closing the window or losing the connection ends the spending.
- Prices come from an `AutoRise...` view in each service. Tests compare that price with what the press really takes, except for the medal, contracts and feathers, which are tested against stand-ins only. In all cases a try that takes more than its price ends the run. A new feature needs a view, such a test, and a line in `features.go`.
- Client: `client-web/src/game/autoRise.ts` and `client-web/src/ui/autoRise.ts` (`autoPress` makes the button).

## What it covers

Awakening, contracts, feathers by gold (shown where "Tăng 1 điểm" is shown), prayer circles, stone seals, pet talents, growth of the fairy, war spirits (both pages), explorer medal, guard beasts, heart vessels, fusing hearts. Pet talents have no button of their own: "Tự động" stands in the question that is asked when gold is chosen. None of them can lose a level on this path.

- Contracts and feathers pay from the purse chosen in the bag: gold or bound gold.
- Awakening, contracts, vessels and fusing use what is owned first and gold for the rest. Awakening also takes silver.

## Left out

- Pet "Cường Hóa": paid with inner pills, not gold, and stars can fall.
- Ky Linh and artifact rerolls: random lines, good ones could be lost.
- Obsidian points: the player chooses the way. The special course is already bought by number of levels.
- Ways paid only in silver.

Tried in the running game on 29 Dec 2026 with client1's character Mai (99), all kinds: the gold in the result window equals `player.currency_ledger`, never above the typed sum; stop, a chosen level, the top level and closing the window midway work too. Mai got level 120, rank 3, one day of VIP, gold, a fairy and pet 1993 for it. The button of "Vũ Hóa" shows only with VIP, like "Tăng 1 điểm" beside it. Not tried: two signs in at once, a lost connection midway.
