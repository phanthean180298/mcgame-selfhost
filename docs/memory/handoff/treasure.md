# Handoff: treasure maps, achievements, hidden events, marriage, sworn friends (25 Dec 2026, 21:05)

From the thread that did the treasure maps. Work goes on in "Hoàn thiện game và đẩy lên git".
Rules: windows exactly at the original's places, only frame and font new; numbers from the original tables only, a number without a source goes on a list for Phan; tell Phan the plan before a test in the game.

## Done (committed)
- Treasure maps, `6ccd4e5a`. Phan approved the prizes at 16:52. See `../treasure-map.md`. Not tried in the running game.
- Achievements, server part, `b9b2e8b9`. See `../achievement-system.md` (calls, 61 achievements not counted and why, readings for Phan to confirm). Package tests pass; the reward handler has no test of its own; not tried in the running game.

## Waits for the next server build
- Both commits above need a server build and restart.
- Data step: migration `20261225101911_achievement_counts.sql` was not applied at 21:04 (newest applied: `20261225101500`). `make game up` applies it. It ran without error in a transaction that was rolled back.

## Half done: buttons of events 24, 38, 41, 44, 55
All five are enabled in `data_tbl_activity`. They are hidden because `EVENTS` in `client-web/src/ui/eventBar.ts` has no picture for them. Nothing in the repo is changed yet.

| Event | Name in the table | Picture number, name of the file | Window of the original | Server |
|---|---|---|---|---|
| 24 | Ma pháp bí trận | 776, `formation` | `MagicArrayPanel` | `handlers/prabuff`: `getMagicArrayData`, `addPracticeExp`; `unlockMoney` was not looked up |
| 38 | Ảo cảnh tầm bảo | 1147, `mirage` | none, the button calls `canEnterTreasureHunt` | `handlers/activity/mirage_stage.go` |
| 41 | Quảng trường kỳ thạch | 876, `plaza` | `HulaPanel` | `handlers/activity/gem_plaza*.go`; `hulaGetRankData` answers directly |
| 44 | Chiến trường tula | 2354, `battlefield` | `DotaPanel` | `handlers/activity/tula.go`; the panel comes as `onDataGetPanelData` |
| 55 | Tiêu trừ hoàn lạc | 1734, `tripletown` | `TripleTownPanel`, `TripleTownTurnPanel` | `handlers/activity/triple_town.go` |

- Numbers 876 and 1734 were matched by the Chinese name of the picture (Qishiguangchang, huanlexiaochu), not by looking at them.
- Pictures are in `~/Documents/mcgame-art/nut-goc`: originals in `goc/`, enlarged in `ra/plus/mau` and `ra/plus/vien`. Nobody has looked at the enlarged ones yet.
- Next for the pictures: add their words to `cong-cu/chu.json`, run `cong-cu/ghep.mjs <names>`, look at the result, then pack with `../khung-client-web/pack-icons.mjs` from a copy of `tam-client-web-4/` plus the five. This rewrites `icons.webp` and `icons.json`, so agree with the pictures thread first.
- Then add the five lines to `EVENTS` and the windows to `eventWindows.ts`. The windows also need what happens on the event maps (stones to swap, fights); whether client-web handles those messages was not checked.

## Left
1. Event 56, Lợi tức mua sắm: `enable` is false in the table. The server only answers with an empty panel (`initMonthWelfarePanelData` in `handlers/activity/backlog_panels.go`).
   - Calls of the client: `getMonthWelfareZK`, `playMonthWelfareTurnTableOne`, `playMonthWelfareTurnTableAll`, `buyMonthWelfareItem`, `getMonthWelfareBag`, `getSingleMonthWelfareItem`, `getAllMonthWelfareItem`, `monthWelfareBagSort`.
   - Messages it waits for include `onMWTurnTable(prize, data)`, `onbuyMonthWelfareClient(item, kind)`, `onbroadCastMonthWelfareMsg`. The panel reads `{data: {zpnum, Keynum, HadItemArr, xgnum}, conf: {start, end, integralonce, iInfo: [{iid, inc, price}]}, zpitem: {1..10: {iid}}}`.
   - The goods, prices, limits, ten wheel prizes, their chances and the discounts were sent by the old server. No table named for this event was found in the `data` schema; `data_tbl_plan` was not searched. If nothing turns up, they need a list for Phan before any of it is built.
   - Texts: `MONTH_WELFARE_PANEL` in `Language.as` (level 30, at least).
2. Marriage: the server has `initMarriage`, `marriageSeeking`, `marriageRequest`, `marriageReqFeedback`, `cancelMarriageSekInfo`, `getCoupleRank` (`handlers/marriage`) and the wedding hall calls and `changeRing` (`handlers/wedding`). The lists come as `onInitMarriageSekList` and `onInitCharMarriageList`. Missing: the windows in client-web (`MarriageManagerPanel`, `MarriageSeekingPanel`, `WeddingBookPanel`). `../marriage-system.md` still says the wedding calls do not exist, and `../client-web-windows.md` and `panels.md` say marriage has no server side; both are out of date.
3. Sworn friends: only the relation type `RelationshipTypeBrother = 5` was found on the server, no calls. Prices are in the client texts: `CALLBACK_S[198]` to `[207]` in `Language.as` (2 million silver for each member, 300 gold for the title, 100 gold and 2500 intimacy to leave). Achievement 6073 Kết Nghĩa Kim Lan waits for it. A new rule goes into `internal/application/achievement/rules_world.go`.

## Found, not fixed
- Wish tree: prizes with `ti` 12 are pets, but `grantEntry` in `internal/application/lotto/service.go` gives the item with the same number (458 rows of draw type 2, 342 of type 3; `q` is ten times the growth rate).

## Traps
- `supabase db diff` also prints other people's changes, once even a drop of `pet_buffs`. Keep only your own statements.
- Many sessions edit the same files. Commit by explicit path and check `git diff` of shared files for lines that are not yours.
- Exact sizes of an original window: `client-web/tools/original/look.mjs`, needs client-demo on 5174, one run at a time.

## Uncommitted files
None of mine in the repo. The changed files in the working tree belong to other sessions.
