# Handoff: items, bag, chest, mail, trade (2026-12-25, 21:05)

Nothing below was tried in the running game. No open changes of this thread are left in the working tree.

## Done

- `ee57c4b7`, `3ec241bc`: a split pile keeps colour, level, lock and end time; things only go to the bag page they belong to; throwing away always needs the second password.
- `8a6da1ac`: chest window, `client-web/src/ui/chestPanel.ts`, `game/chest.ts`.
- "fix: bag and chest can be sorted again at once": the 30 s wait in bag and chest and the 3 s limit of `bagSort` are gone. Needs a server build. The confirm question stays, as in the original.
- `player.pet_buffs` is in the database now (checked 21:04), so pet food no longer waits for the migration.
- Older work and all findings: `docs/memory/item-inventory.md`.

## Left of Phan's list of 25 Dec, evening (comes first)

Phan's words: "bỏ túi mở rộng tạm thời", "tăng số túi đồ tối đa lên 20, túi pet thành 40", "ấn vào kho chưa thấy hiện box nhập pass rương để nhập / số túi rương cũng nâng lên 20 như túi đồ", "Fix mở các túi quà pet và các loại túi quà, rate theo những gì đã có trong source gốc, những túi nào chưa rate hay list item thì báo t".

Points 1 to 4 are written and committed (25 Dec, 22:00), tests pass, not yet tried in the game:

- Chest: `ui/talk.ts` asks for the second password (`askPassword`) and sends it with `npcFuncClick`.
- 20 pages in bag and chest: place numbers in `domain/item/sid.go` (bag pages 8 to 20 are 3001 to 3390, chest pages 6 to 20 are 4001 to 4450), `MaxBagTabs`, `MaxBankTabs`. `moveItemToPage` has page type 3 for the wide bag. Client: `ui/tabStrip.ts`.
- 40 pages of pets: 720 places, opened one by one with book 326 as before.
- Side bag: gone from the client; herbs, fish and ore go to the bag; `EmptySideBag` moves what lies there at sign-in.

5. **Gift and pet bags.** Not started; the server log of the last 12 hours showed no refused use that my search found. Known: `data.data_tbl_item_award` has 0 rows, so random bags have no odds in the data; those with stated contents work (`stated_bags_data.go`, `effect_stated_pets.go`, `effect_stated_choices.go`). A bag of 12 pets cannot open with 6 pet places, so check that the refusal says so. Then go through every item of type 508, 509 and 550, and give Phan the list of bags without odds or contents. Do not make up odds. The 5% of the wings in 4190 is taken out (no source).

## Left after that

- Hover texts and the words when a thing cannot be used.
- Mail window: server ready (`docs/memory/mail.md`), no button or window in client-web. Between players text only, attachments only from the system. Layout: `cd client-web && node tools/original/look.mjs MailManagerPanel MailPanel`.
- Trade window: server ready, no button or window in client-web. Layout: the same tool with `TradePanel`. The original offers trade from a player on the map; money and gold can be typed only before the lock.
- Plan for Phan before any test in the game (client3 or peak3, one browser).
- Open question to Phan, asked twice, do not ask again: which item replaces Linh Lung as the Saturday surprise of the sign-in (I proposed 1 Chocolate).

## Faults known, not repaired

- **Trade, locked pile:** after the lock a side can still split the offered pile, and the other side gets fewer than shown. Compare the count of every offered pile with the one at the lock in `validateTradeItems` (`application/trade/service.go`) and again in `tradeParty.take` (`infrastructure/cache/trade_exchange.go`), with a test. Do this before the trade window opens to players.
- Trade: some refusals are English; check that a trade ends when a side disconnects; trading pets is not built.
- **Split and crash:** the new pile is written at once, the smaller old pile only within about 60 seconds. A crash between doubles things. Save the player right after a split.
- `UseItemGold` with book 324 answers success and does nothing, so the chest page cannot be bought with gold as in the original.

## Traps

- Other threads leave open changes in the same files. Test in a copy of the last commit outside the project, and commit only your own lines by path.
- Read `.claude/skills/asset-safety` before touching mail or trade.
- Migrations come from `supabase db diff`. `add_intimacy` and `pet_buffs` were written by hand against that rule.

## Bags (25 Dec, evening)

- Pet bags and choice bags no longer guess creatures from the text. The guess gave the wrong quality and could give a monster for a bag of wings ("Ác Ma") or a box of stones. Everything is a table by item id: `effect_stated_pets.go`, `effect_stated_choices.go` (pets with exact quality, wings with colour), `stated_bags_data.go`, `stated_gift_bags_data.go`.
- What a bag holds is in `data.bag_contents` since 2026-12-26 (`docs/memory/bags-without-contents.md`). The original data holds no odds at all.
- Bags without contents or odds are refused and stay in the bag: list in `../bags-without-contents.md`.
