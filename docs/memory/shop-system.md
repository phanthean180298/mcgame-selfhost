# Shop System

## NPC Direct Shop Callback Routing

Direct NPC template shops (`npc.ShopID > 0`) must always use the standard `onOpenShop` callback path from `internal/presentation/rtmp/handlers/npc/npc_click.go`.

`openShopById` is reserved for explicit special-shop scripts such as the handlers in `npc_script.go`. The Flash client binds those callbacks to different data sources:

- `onOpenShop` -> `TBL_SHOP` / `TBL_SHOP_SLOT`
- `openShopById` -> `TBL_CREDIT` / `ViewManager.NPCSHOP_CONFIG`

Shop IDs overlap between those systems, including low IDs such as `2`, so numeric heuristics like `shopID <= 7` are not valid for direct NPC shop routing. That overlap is what caused normal NPC shops such as `Tiệm Thuốc Ông Vương` to open the courage-shop panel (`NPC_SHOP_PANEL[100]`, "Shop Dũng Khí") instead of the standard shop UI.

## Shop Purchase Bag Slot Sync

Shop purchases can touch more than one bag slot in a single operation. A large buy may both fill an existing stack and create one or more remainder slots.

The Flash client only stays visually correct if the server sends `onAddCharactorSlot` for every changed bag slot, not just the last modified item. `internal/application/shop/purchase_sync.go` now snapshots matching bag items by `templateID`, `itemType`, and `isBound`, then returns `AddedItemDTOs` for every changed slot after `BuyItem`, `BuySystemItem`, and `BuySystemItemMulti`.

This keeps immediate shop updates aligned with later `bagSort` results and preserves the bind-state rule: stack only into slots with the same bound/unbound state, and send separate slot updates when the purchase creates a new remainder stack.

## What a purchase accepts (2026-12-23)

- Only `TBL_SHOP_SLOT` ids. An item or equipment template id is refused; before, a modified client could buy about 2,500 items no shop lists.
- VIP slots (`sid = 99`) only through `BuyVIPShopItem`, which checks the rotation and the one-purchase limit.
- Each slot is charged in its own currency: `BuySystemItem` hands silver and special-currency slots to `BuyItem`, and point-only slots are refused since bonus points buy nothing (25 December 2026). Before, 1,858 of 2,543 slots cost 0 through the system shop calls.
- The cart (`BuySystemItemMulti`) takes gold slots only.
- Items without a working feature (`internal/domain/item/unfinished.go`) are refused with a clear message.
- Hidden slots (`st = 5`) are still sold at their listed price, because some client panels look prices up in them.

## Selling and point balances (2026-12-23)

- `sellItem(itemId, "")` sells the whole stack through `player.sell_bag_item`: the item is removed and the silver paid in one statement, so an item pays once and only to its owner. Bound items pay bound silver.
- A purchase in a point currency reports the balance left under that currency's client key (`BuyResult.PointBalances`). Point currency ids overlap silver and gold ids 1 to 4, so never map them with `getCurrencyKey`.

## Prices edited from the dashboard (2026-12-26)

- `/dashboard/shops` edits price, currency, mark and sale state of a slot through `public.save_game_data('slot', ...)`: one transaction, with a version, a history and an undo. Nothing is added or deleted. Migration `20261225171330_shop_and_loot_edits`.
- `data.data_tbl_shop_slot.closed` takes a good off sale: every way of buying refuses it. Mark 5 only hides it, see above.
- A trigger tells the server, which reloads the table at once (`cmd/gameserver/live_tables.go`, `internal/gamedata/reload.go`). The price **shown** comes from the client's own pack (`client-web/tools/pack/shops.ts`), so it changes with the next pack only.
- A slot with both a gold price and a point price charges gold. Slots 3072 and 3084 used to charge the bonus points.
- What a shop pays back is never more than the cheapest silver price of any slot, closed ones included, and is computed again after a reload. A price lowered for a while still lets people buy cheap and sell after it rises; the page warns when a price is below the buy-back price.
- The columns `amount` and `sale` are read by nobody, so there is no stock and no struck-out old price. VIP slots (99) must keep a gold price: the function refuses 0.

## The price shown is the price paid (2026-12-26)

- `shopPrices(shop)` or `shopPrices([slot, ...])` (at most 500) answers `{goods: {"<slot>": [[kind, amount], ...]}, closed: [slot, ...]}`. Kinds are those of `client-web/src/game/shop.ts`: -1 silver, -2 gold, above zero a special currency. `closed` also holds slots that nobody can buy, such as unknown ids. Shop 99 (VIP) answers empty; it has its own call with prices from the server.
- `buyAmountItemClient`, `buyItemClient` and `buySystemItemClient` take that price list (price of one piece) as a third argument; a cart line is `[slot, amount, prices]`. An old price is refused before anything is paid: `onRedMsg` "Mua thất bại: giá vừa thay đổi, hãy xem lại giá mới.", the cart answers `{success: false, items: [], message}` with the same text. Without a list the purchase works as before.
- Code: `internal/application/shop/live_price.go`.

## Point shops, TBL_CREDIT (2026-12-26)

- Nine shops where goods are taken for points (Kết Tinh Trí Thạch, Dũng Khí, Anh Hùng, Sinh Nhật, Kẹo Noel, Đại Tiêu Trừ, Khóa Học, Kho Báu Đại Mạc, Lễ Hội). Opened with `openShopById`. Until 26 December 2026 the server only pretended: every exchange gave nothing and set the Achilles medals to 500.
- `exchangeItem(credit, amount)` calls `player.buy_credit_good`: price, points, limit and goods in one transaction, a row in `player.credit_purchases`, then memory follows (`PlayerCache.Grant` with `PointType` and `PointCost`). It answers the counts of the same kind of limit; a refusal is a red note without an answer. `updateLimit` answers the four counts.
- Limits: 1 a day, 2 a week from Monday, 3 a calendar month, 4 for ever, all in Vietnamese time, for one character. Text of the original: "Giới hạn đổi mỗi người".
- Which points a shop takes: `creditShopPoints` in `internal/application/shop/credit.go`. The server keeps no points `dmbk2509p` (shop 8) and `tkyyhpointV2` (shop 9), so both refuse.

## Pet arena shop, 98 (2026-12-29)

- Opened from the Đấu Pet window with `openShopDirect(98)`; it takes `paPnt` (currency 19). No NPC has this shop, so the packer (`client-web/tools/pack/shops.ts`) left it out and the window stood empty. Shops of that kind are listed in `OF_WINDOWS` there. Shop 115 (`PetArenaActivityPanel` of the original) is of the same kind, but client-web has no window for it.
- Its 50 goods and prices equal the six pages Phan sent on 29 December 2026. Two more on the last page have no template in our data: orange books "Kích Thích ..." and "Vạn Pháp ..." at 30,000 points. The four "Kích Thích Tiềm Năng" books are purple, so they are not taken for the first one. Waits for the full names and texts from Phan.
- "Mật Thư" and "Cấm Kỵ" books name two skills under "Cần có". `LearnSkillFromBook` does not check them.
