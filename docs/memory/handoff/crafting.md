# Handoff: crafting check and event windows (25 Dec 2026, 21:10)

Work goes on in "Hoàn thiện game và đẩy lên git".
Rule from Phan: only the frame and the font are new; layout and content of every box stay as in the original, and all features must be usable. Rows and states: `../client-web.md`, section "Các cửa sổ đúng từng điểm như bản gốc".

## Done (committed)
- Crafting system and every tab of the gear crafting table: `8329a3c`, `d8a1914`, `023490b`. Knowledge: `../crafting-system.md`, `../crafting-panel-client.md`.
- Windows at the original's exact numbers: Sổ ma thú and Shop VIP `06c8ef2b`, Báo danh `92989860`, Ủy thác `baf52535`, Trang Viên with shop, store and events `c6777a68`.
- Icon hues of items and equipment, 780 pictures: `56c0f39c` (`tools/pack/tint.ts`, `pnpm pictures icons`).
- Checked: pictures beside the original with sample data, and the tests of these files. NOT checked: the whole suites, and nothing with a real character on the server. Phan has not answered the test plan.

## Waits for a server build
- `e190c394`: the quick fight of Sổ ma thú refuses instead of finishing for free. Not known here whether a later build already contains it.

## Half done: Trang Viên
- The button "Canh giữ" only says that it does not exist yet. It needs `PetFightConf.as` (`getPetConf`, `petFightConf`; server `handlers/petarena/handler.go`).
- The tab "Báo danh thi đấu" lists saved fights but cannot play them (`replayPetFight` is registered on the server).
- The hand beside a friend never shows: `GetFriendFarm` in `handlers/farm/magic_estate.go` always sends `st: false`.

## Left, in this order
1. `PetFightConf`, because Ảo ma needs it too.
2. Ảo ma (81, `XiulianshiPanel`, 730x500). Client code read, nothing written. Server: `handlers/activity/tower_rooms.go`, answers with `onHMTXLSData`; the log comes by `addHMTXLLog`.
3. Bí cảnh (59, `SecretTreasureHuntPanel`), Đại tiệc (63, `AnniversaryPanel`), Lễ hội (25, `SmallGamePanel`, a list of games).
4. R.luyện (43, `TrialsPassMainPanel`; server lacks `trialsTimerAward`), Phụ bản (48, `AutoTaskPanel`; server lacks `autoTaskSweepSure`, `autoTaskSweepCancel`).
5. Quick fight with a ticket: `bossDailyFinishByCard` in `handlers/activity/boss_daily.go`. Write it only if the original's texts say what it costs and gives; else ask Phan.
6. Auction, below.
7. Sự kiện mới (9) and Phúc lợi (-1) wait for server parts, listed in the table of `../client-web.md`.

## The auction: nothing written
- Original: `AuctionPanel.as` and `PMAuctionPanel.as` in `docs/client/view/view/compDragable/`. client-web has no way in.
- `AuctionPanel` calls `auctionSearch` (2760), `auctionBid` (id, amount; 2644) and `auctionBidMax` (id; 2445), each with an answer to the call itself, not a callback.
- Server: `auctionSearch` and `closeAuction` are empty functions in `handlers/stub/handler.go`. `auctionBid` and `auctionBidMax` are not registered at all. A search for `remote.call` found no call in `PMAuctionPanel.as`; how a player puts something up for sale is not traced yet.
- There is an operations switch `auction`, off unless set: `internal/infrastructure/config/store/store.go:141`.
- Asked for by the coordinator: fees and times only from the original, items and money never doubled or lost, with tests. Read the skill `asset-safety` first.

## Traps
- `src/ui/exact.ts` holds the helpers for exact places. Use them for every new window.
- At 21:05 the copy of `docs/memory/client-web.md` on disk was older than the last commit in two rows (26 Ấn chương and 35 T.phú pet: "đang làm" on disk, "xong" committed). Committing the whole file would undo those rows.
- Files several threads edit at once (`eventWindows.ts`, `data.ts`, `client-web.md`): `both.py` changes the disk and the committed version together and stages the latter. Always read `git diff --cached` before the commit.
- `icons` packing skips the portraits listed in `art/redrawn.json`; keep that.
- `resetprop.go`, `sublimation.go`, `star.go` and `application/magicweapon/resolve.go` belonged to the equipment thread, not to this one.
- The Mac was overloaded today: one headless browser at a time, tests of own files only.

## Tools, outside the repo
Copied to `~/Documents/mcgame-art/cong-cu-so-hinh/`:
- `as.py <Panel>` prints layout and code of an original panel; `XiulianshiPanel.txt` is its output for Ảo ma; `symbols.json` lists the symbols.
- `goc/`: `five.mjs` photographs original windows, with the pictures made so far. `xem/`: `xem.mjs` photographs mine with sample answers from `xem.ts`.
- `xem.mjs` and `goc.mjs` hold the old temporary folder in the constant `S`; change it before use. The copies have not been run from the new place.
- Sharpened symbols: `~/Documents/mcgame-art/khung-goc/lam-su-kien.mjs`.

## Uncommitted files
None of this thread. The changed and untracked files in `git status` at 21:05 belong to others.

## Open questions for Phan
1. Gold price of Bụi Vô Hạn (item 4841).
2. The gifts of the Saturday surprise day, and approval of the Thursday tiers.
3. "Ok" for the test in the game: the plan was posted, no answer yet.
