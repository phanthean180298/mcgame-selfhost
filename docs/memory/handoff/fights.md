# Handoff: fights and smoothness (25 Dec 2026, 21:05)

Work goes on in the thread "Hoàn thiện game và đẩy lên git". This was the thread "Sửa lỗi gặp khi chơi".

## Done

- **Fights stop in another tab** (Phan 20:22): repaired in 11fecf43, built to port 5191. `client-web/src/clock.ts` counts time in a worker (`later`, `every`, `pause`), because browsers slow the timers of hidden pages and stop drawing them. `scene.ts` steps the ticker every 50 ms while hidden and takes the drawing off. Checked on the real server with peak6 and automatic fights: drawing and page timers were switched off by a script and `document.hidden` set, and fights began, were played and ended, and the character walked. A real switch of tabs was not tried, nor a stay of many minutes. A new timer in a fight, a walk or the automatic player must come from `clock.ts`.
- Layout of the fight screen (e4e6b844); skill window, bag and pet window choose for the turn (c7855fe9, `client-web/src/ui/forFight.ts`); a called pet fades in once (7244fe04, not seen again in a real fight).
- Tried on the real server and right: start and countdown, defend, change of places, a failed catch, the knight's skills Bài Sơn Đảo Hải, Hoành Tảo Thiên Quân, Huyết Mê Cuồng Sát, Thiên Ma Giải Thể, Ngưng Khí Quyết, Ma Tính, a state over the head, calling a pet, a pet's plain blow, falling, a refused passive skill of a pet.

## Left, in the order of Phan and the coordinator

1. **Lag** (Phan 20:18): "việc di chuyển, gặp quái và màn đứng đợi màn hình trận hiện lên đang quá lag". Nothing measured in client-web yet. The half second in `docs/memory/client-web.md` was measured in the old client-demo. Not proven, worth measuring first: pictures of the fighters are fetched, decoded and painted in another hue (`shade.ts`, a whole page on a canvas) only when the fight opens; they could be loaded when the map opens. Also the time between `lookForMonsters` and the answer of the server.
2. **Panel of the pet's active skills** in a fight (18:10): now the whole pet window opens. Phan wants a panel with only the active skills; read the original first.
3. **Effects above the heads** (18:10): Phan does not see them. The state Ma Tính (259) of the own character was seen as an icon over the head, so look at other states, pets, monsters, and states that are there when the fight opens. In the original: `_buffContainer`, `addBuff`, `delBuff` in `BattleCreatureView.as`.
4. **Automatic fights** (18:02): no choosing of the action may be shown. `Fight.ask` shows the column (`bar.turn`) and waits 400 ms (`AUTO_PAUSE`) also when automatic. Check the original.
5. **Superfluous Auto button** (20:23): the picture shows the orange "Auto" above "Thông tin" in the fight, which `BattleBar.rest` keeps while a round is played. Auto is already shown at the quick bar.
6. **"các ô này quá dài"** (18:13): the picture shows the box under the mouse in a fight (`.looked`, `BattleBar.look` in `client-web/src/ui/battle.ts`), stretched by a name with its remark, "Bươm Bướm Quấy Phá【Phụ Quái Phi Hành lv95】 · Cấp: 92 · Mạnh". Take the size and content from the original. `fighter.ts` already cuts the remark at "【" for the name on the field.
7. **Check of the skill pictures** (18:10): characters first, then pets. Corrections go into `BY_NAME` in `effects.ts`.
8. **Trial fights not done yet**: a pet's active skill, a successful catch, heal, items from the bag and the quick bar, fleeing, automatic fight with tactics, boss skills, revival, map bosses, group fights, fights between players.
9. **Missing windows** (`docs/memory/acceptance.md`): fight settings (BattleSettingPanel), blood bag (useBloodBag), watching a fight (startWatch), inviting a player to a duel.

## Traps

- A plain blow is lost when its target dies before the turn. Phan was told and has not decided.
- A monster's plain blow carries `skillEff` and `attackEff` with the same picture. The original draws both, so this is no fault.
- peak6 is a knight of 120 on map 2 without items, so item trials need another character (client3 has some medicine). Its pet Thỏ Baby has almost no life. Monsters on map 2 die at one blow; handbook boss 2261 (`bossDailyBattle`) lasts longer, but the fight of 25 Dec was not finished.
- The coordinator set for trials: only peak4 to peak6 and client3, one browser. Look first whether somebody else is signed in with them.

## Uncommitted files

None of this thread. In the folder, from others: `session.ts` (`learnSouls`), `data.ts`, `eventWindows.ts`, `portraits.ts`, `tools/pack/petData.ts`, `game/petSoul.ts`, `tests/petSoul.test.ts`, `docs/memory/client-web.md`.
