# client-web: windows as in the original (29 Dec 2026)

## The rule

Phan, 29 Dec 2026: every window, button, tab, font and deed goes back to the original ("trả lại như source gốc hết nhé"). The new frame and buttons are dropped. What Phan asked for by themselves stays and stands on a list to approve: `docs/research/2026-12-29_02_GIU_LAI_SO_VOI_GOC_RESEARCH.md` (codes Q, K, N, T). Sign-in and the choice of a character keep the new look. There are no side windows: a question stands in a box (`ui/ask.ts`), a list only under a place on phones and in the seal window.

Older lines in `client-web.md` that say "chỉ khung và font khác" are out of date.

## Parts to build a window with (`client-web/src/ui`)

| File | What |
| --- | --- |
| `original.ts` | `originalWindow`, `showWindow`, `dropWindow`, `at`, `pager`. Positions are the numbers of the `.as` file |
| `exact.ts` | `line`, `press`, `link`, `told`, `rule`, `flourish`, `stepper`, `adder`, `turner`, `spinner`, `box`, `tabsAt`, `shown`, `fill` |
| `tables.ts`, `grid.ts` | tabs, `Grid` (DataGrid), `Tree` |
| `popMenu.ts` | the menu of a pressed line |
| `ask.ts`, `numberBox.ts` | questions, short words with one button, passwords, how many |
| `carry.ts` | `dragged`, `pressed`, `takesDrops`, `takesPets` |
| `tips.ts`, `hover.ts` | `skillTip`, `linesTip`, `hint` |

Button styles of the original and ours: BtnStdRed, Green, Blue, Org = `plain`; CrystalYellowButton = `main`; BtnRed, BtnNormalRed = `pay`; BtnNormalBlue = `blue`; BtnNormalGreen, SmallTab = `green`; BtnSquGreen = class `skill-learn`. Borders: CanvasBorder, RoundedGradientBorder = `.well`; CSSBorder = `.outline`; CanvasShopSlot = `.plate`; txtArea = `.area` or `told`; InputContent = `.field`.

Things that cost time before:

- `Language.as` gives many words two or three values; the running original uses the last one.
- Some decompiled files are empty. The bytecode has the code (`code.mjs`, below).
- A button outside `.original` or `.panel` needs `--d: 1px`, or its picture disappears.
- Rules go into `src/game/`; files used by unit tests must not import `ui/original.ts`.
- Escape closes all windows. Numbers are never grouped by dots (`game/numbers.ts`).
- Words that are too long are made smaller or put on two lines, not cut with "…".
- A window that waits for news shows nothing until the server has told it. Do not draw "empty" as if it were true: on 29 Dec the crystal window showed full pools as shut because the server had been restarted and the page had no connection any more. A lost connection now opens a box with "Tải lại", and `session.sendOnly` opens it again on every call made without a connection.

## Comparing with the original

The tools lie outside the repository in `~/Documents/mcgame-art/khung-goc/cong-cu` (copied on 29 Dec 2026): `lay.mjs`, `tree.mjs` and `fn.mjs` (layout and functions of an `.as` file), `code.mjs Class method` (bytecode), `full.mjs NAME:0,1` (words), `find.mjs` (picture files), and in `win/`: `again.sh` starts a server with made-up answers on port 5197 (`fake.js`, stop it with the pid in `serve.pid`), `orig.mjs` photographs a window of the original from 5174, `duo.mjs` puts both side by side, `guildland.mjs` is a full example. A made-up player for guild windows: `Core.getInstance().player = {guild: {...}, addEventListener(){}}`.

## Locks, mail, arena, guild

- Lock of gold and silver, the second password kept for the session: `game/secondWord.ts`, `game/moneyLock.ts`. A new call that spends free gold needs a line in `RULES`. Only the client keeps the lock, as in the original.
- Mail with a thing, a pet or money: `mail.md`. Pets of the arena and their orders: `pet-arena.md`. Land of a guild: `guild-system.md`.

## Where the next session starts

Phan stopped the work on 29 Dec 2026 in the evening. Open, in this order:

1. **Boss Thế Giới.** The server is ready (`internal/application/worldboss`, `handlers/activity/world_boss*.go`), the client calls nothing. Notes below.
2. **Võ Đài Đông Huyền.** The same (`application/dongxuan`, `handlers/activity/arena*.go`, `arena_refund.go`); its windows in the original are not read yet. Sunday 18:50.
3. The other lines T of the list.
4. Answers of Phan to the lines Q. For Q1 the row `feature_guild_material_enabled` = `true` in `public.game_tuning` (not in a migration) opens the material donation without a build.

### Boss Thế Giới: what is known

Calls to the server: `canEnterWbMap(id)`, `wbLeaveMap(id)`, `wbBattleCheck`, `wbReliveNow`, `wbStrongBattle(1 gold | 2 silver)`, `wbAutoBattle(id, on)`, `takeWbAward`. News: `initWbView(left, auto, hp, maxHp, cheer, {globalRank}, {classRank, myRank}, hurt, online, null)`, `onBossHpChanged(hp)`, `updateWbStrongLabel(level)`, `onShowWbTimer`, `onClearTimer`, `onUpdateWbResult({award, rank1, rank2, hurt, money, exp, luckyNum, name})`, `onClearWbView(isOver)`.

- `initWbView` shows the strip and the ranks, hides the quest guide, and puts "leave" and "fight" beside the small map in place of the line button (`MiniMapCanvas.changeWbBtn(2)`). `onClearWbView` brings all back.
- Strip `compMain/WbAutoBattleCanva.as`, 300x150: tick "auto" at 50,0; time left 150,0 and people 300,0 in #1DEEFB; health bar 0,20 300x30 (`WbAutoBattleCanva_element`, frame = lost health x 94 + 6), numbers 150,20; two buttons 50x50 at 140,50 (gold) and 230,50 (silver), styles BtnWbGold and BtnWbMoney. Health lost by others jumps up in red.
- Cheering: 2 gold or 250000 silver, 20, 40, 60, 80, 100 percent, chance 100, 85, 65, 45, 25 percent. Both buttons rest at level 5.
- Ranks `compMain/WbRankCanvas.as`, rest time `compDragable/WbTimerCanvas.as`, end `compDragable/WbResult.as` (the server pays at once and sends an empty `award`, so only the button OK shows).
- The sign of the event is row 15 of `data.tbl_activity`, off now. Life of the boss and prizes have no source.
