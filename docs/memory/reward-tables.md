# Reward tables, gifts and transfers (2026-12-30)

Every source of gifts can be read and changed on the admin page. Values in the game did not change with this work: the starting rows are the ones the code had.

## Reward tables

- `internal/domain/rewardbook`: a package names its table once (`rewardbook.New`) with its columns and starting rows. 35 tables: sign-in, wishing, events, floors, achievements and more.
- The server writes the definitions to the database at start. An edited copy replaces the starting rows while the server runs, and is read again right after a save (log line `reward tables read`, with the number of edited tables). Rows that do not fit the columns are refused and the old ones stay.
- A new reward table goes into a `rewardbook` table, not into a plain Go variable, so that the page shows it without more work.
- Pages: `/dashboard/gifts` (all sources), `/dashboard/gifts/table/<id>`, `/dashboard/gifts/plan/<id>` (rows of `data_tbl_plan`, wishing and fortune sticks included).
- Every save goes through the change log of the game data. "Trả về bản gốc" undoes to before the first change, for reward tables, plans, bags, items, gear, shop slots, loot and boss loot.

## Rates without a restart (2026-12-30)

Rule of Phan: every rate that can be edited on the admin page counts in the running server, without a restart.

- One way for all: a database trigger tells the server which table changed (`config_change`), and the server reads that table again. Settings and multipliers go to the config store, tables of the game data to `gamedata.Reload`, everything that was a number in the code to `rewardbook`.
- Chances of stars, refining, crafting, mixing, wings, feathers, pet gear, pet stars and fusion, catching, Kỳ Linh, weapon lines, Ma Tâm, crystals, Giác Tỉnh, fairy, monsters on the way and quest drops are `rewardbook` tables of `GroupRate`, in a file `rates.go` (or `workshop_rates.go`, `encounter_rates.go`) of their package. The starting values are the old ones.
- The `Note` of a rate has several lines: what the number does, its unit, an example (Phan, 30 Dec). `cmd/gameserver/rate_notes_test.go` fails without them. Change the note together with the formula.
- `Total` in a table: the cells of every row must add up to it. Checked by the page, its API and the server. A refused or unreadable table keeps the numbers in use.
- Read the rows at the moment of use. A copy made at start does not follow the page.
- New live tables here: `data_tbl_sceneitem_instance` (places of map objects), and the tick of the scheduled bosses.
- Since 30 Dec also: `rate_awaken` (77 steps), `rate_sublime`, `rate_sublime_pet`, `rate_mount` (chance and luck per failure). They start with the numbers of the seeds, a test compares them. The columns `rate` of `data_tbl_awakening` and `data_tbl_sublimation*` and `exp`, `add_rate` of `data_tbl_mount` type 2 are no longer read for the chance.
- Windows show the chances in use: the RPC `workshopRates` answers every rate table with `Shown`, and `client-web/src/game/liveRates.ts` asks it each time the workshop, wings, pet training, Ma Tâm, Giác Ngộ or mount window opens. The packed numbers are only for a server that gives no answer. A new table shown in a window needs `Shown: true` and a `chanceIn("<key>", row, packed, column)` in the client. The old Flash client keeps its own numbers.
- Names and descriptions of things are packed with the client too and change there only with a new pack.

## Sets from the web

- `dashboard/src/lib/gift-sets-data.ts`: 60 sets with the address of each source. All start switched off. Things the data does not have are listed in the set and never replaced by something else.
- A set that is on can be chosen when sending a gift or making a code. It changes no reward by itself. 13 bags can be filled from their source in the bag editor; nothing is kept before "Lưu".
- Sets marked "Bản gốc phát theo nạp hoặc tiêu" were tied to real money in the original.
- No source gives the odds of wishing or of pet souls.

## Sending and taking back

- `/dashboard/mail`: up to 20 things to one, several or all characters. One system mail per thing; money and gold only in the first. The reference is `<batch>#<n>`.
- `player.recall_gift`: takes back what is not claimed yet. For all receivers it also stops a send that is still running; for single receivers the send must be finished.

## Codes

- `giftcode_campaigns.limit_by`: `account` (start value) or `character`. The uses of a code are listed in the window "Danh sách mã", tab "Ai đã dùng".
- A new campaign starts with no gifts. Before, 500 gold and 101,000 silver were filled in.
- The random part of a code has 8 to 32 characters, the same limit on the page and the server.

## IP and clones

- `/dashboard/addresses`: shared addresses, "Dồn đồ về một nơi" (one account that gets from several), "Giao dịch và thư" (every trade and mail between two accounts). Warnings only, nobody is punished.
- Private addresses never count as shared. On a test machine all players have one, so that list stays empty.

## Creatures

- `/dashboard/creatures` reads `data_tbl_creature`, with maps, levels and the number of drop rows. It used to look for a file that does not exist.

## Known and left alone

- Wishing kinds 2 and 3 draw from all codes of their kind, gifts of other events included.
- `GetStageConsumeAwardList`, `GetConsumeAwardList` and `GetPointAward` answer made-up data.
- `/dashboard/map-viewer` needs map files that are not in the project and is not in the menu.

## Tests

`dashboard/test/{gifts,transfers,creatures,system-mail}.test.ts`, `internal/domain/rewardbook`. Tried on a copy of the database: save, stale save, back to the original, send, take back, a code used by two characters of one account with both limits. Not tried: any of it on the live server or inside the game client.
