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

Only read, no code written yet for any of these:

1. **Password of the chest.** Cause found: `NpcFuncClick` (`handlers/npc/npc_click.go`) wants the MD5 of the second password as second argument; `session.openService(npc)` sends none, so the NPC only says "Vui lòng nhập mật khẩu rương!". Ask for it in `ui/talk.ts` `serve()` for type 7 (`secondPassword()` of `ui/ask.ts`; `askBox` takes words only, so it needs a form) and send `npcFuncClick(npc, md5(word))`. A right one opens the window through `initViewBankPanel`, a wrong one is said by the NPC. The server also sends `setClientDP` with the hash; the original kept it and did not ask twice.
2. **20 pages in bag and chest** (30 places each). Reading chosen: this is the most one can open, still page by page with books 325 and 324.
   - Server: `MaxBagTabs` 7 and `MaxBankTabs` 5 in `domain/character/character.go`, `DefaultBagSlots` 210 and `DefaultBankSlots` 150 in `domain/item/item.go`, `adminMaxBagSlots` in `adminhttp/send_item.go`, `maxBagTab`, `maxBankTab`, the literal 7 and the tab numbers in `handlers/item/bag.go`.
   - Place numbers (SID): bag 2101 to 2310 is followed at once by the quest page 2311 and the pet page 2341; chest 301 to 450 is followed by the guild store from 501. Plan: extra bag places 3001 to 3390, extra chest places 4001 to 4450, both handled before the `sid >= 2800` branch of `ParseSID`; old numbers stay, so the original client still works. `calculateSID` in `handlers/gamedata/helpers.go` is a second copy (its quest page starts at 2301, not 2311): use `Item.CalculateSID`. `application/pet/equipment.go:219` adds 2101 by hand.
   - `moveItemToPage(sid, 1, tab)`: tabs 8 and 9 mean quest and pet page for the original client. Give the new client a page type of its own instead of new meanings for 8 and 9.
   - `application/pet/equipment.go` looks for free places up to `DefaultBagSlots`, not up to the opened pages. With 600 this puts gear on closed pages: use the character's `MaxBagSlots()`.
   - Client: `BAG_PAGES` in `game/bag.ts`, `CHEST_PAGES` in `game/chest.ts`, `Places` in `game/items.ts` with `lying` there, `within` in `game/workshop.ts`, `isFrom` in `bagPanel.ts`. The tabs no longer fit in one row: a strip that scrolls with an arrow at each side. The tests `bag.test.ts` and `chest.test.ts` state the old counts.
3. **40 pages of pets** (18 each, 720 places). `PET_TABS` 10 in `bagPanel.ts`, `petPlacesByBooks` 84 in `application/item/effect_scroll.go`, `MaxPets` 180 in `domain/pet/pet.go`. One book 326 opens one place only.
4. **Temporary bag away** ("Túi tiện dụng", "Túi mở rộng di động", "Túi ma tâm tạm thời").
   - Client: the handle at the right of `bagPanel.ts`, `ui/sideBag.ts`, `ui/sideBag.css`, `game/sideBag.ts`, and its part of `tests/cart.test.ts`. `sideBag` in `ui/workshopBag.ts` is something else and stays.
   - Server: `sendProductTempReward` and `sendTempBagReward` in `handlers/npc/gathering.go` put herbs, fish and ore into it: give them to the bag, with `onAddCharactorSlot` and `onAddItem`.
   - What lies there must move to the bag, or players lose it from sight: at login before `GetAllItems` in `handlers/auth/login_payload.go`, with `FirstFreeSlot`; what finds no room stays for the next login. Character 179 has three piles there. `EquipPetItem` uses this slot type for a moment with a negative index: leave that.
5. **Gift and pet bags.** Not started; the server log of the last 12 hours showed no refused use that my search found. Known: `data.data_tbl_item_award` has 0 rows, so random bags have no odds in the data; those with stated contents work (`stated_bags_data.go`, `effect_stated_pets.go`, `effect_stated_choices.go`). A bag of 12 pets cannot open with 6 pet places, so check that the refusal says so. Then go through every item of type 508, 509 and 550, and give Phan the list of bags without odds or contents. Do not make up odds. One odd is ours already: 4190 gives wings in 5% (`extraChancePercent`); tell Phan.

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
