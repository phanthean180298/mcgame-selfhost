# Handoff: windows of client-web (25 Dec 2026, 21:05)

From the thread "Reart icon và bảng hệ thống". Work goes on in "Hoàn thiện game và đẩy lên git".
Rule from Phan: every window keeps the layout and content of the original; only the frame and the font differ. All features must be open.
More on each window: `../client-web-windows.md` and `../client-web.md`.

## Done (committed)
- Windows 1:1 with the original; bag, big shop, shops of people at every place (`f2d706f7`, `3ffe5772`).
- Cart, side bag, bag actions, names of things in the chat (`6be1c69a`, `4c88a4ef`).
- Phan's two shop faults of tonight (`0d6d2077`): two quick presses open "Chọn số lượng" (`numberBox.ts`), one press only chooses, the mouse shows the explanation; the fold arrows are pressed on themselves alone. Clicked through in a browser with sample data, not bought in the game.
- Two buttons round the map moved 5 to 6 dots left, away from the arrow (last commit of this thread, only seen before the move).

## Waits for the next server build
- `c607cf82`: the cart takes free gold for goods marked `Gt = 1`. If the running server is older than this commit, such goods are paid with bound gold.

## Half done: Đấu Pet
Nothing written. Not settled which window the button of the original opens. Two candidates:
- Pet arena: `PetArenaPanel.as`, opened in `MiniMapCanvas.as` near line 1631 (`PANEL_PET_ARENA`); server `handlers/petarena/`.
- Pet tower "Không Gian Điêu Khắc": `docs/memory/pet_ppve.md`; server `handlers/activity/ppve_panel.go`, `ppve.go`.
The button is "Đấu Pet" in `client-web/src/ui/sideMenu.ts`, wired in `src/main.ts` (`showSideMenu`).

## Left, in the order the coordinator gave
1. Đấu Pet; Bay/Xuống (find what the button does; if it only opens the mount window, connect `mountPanel.ts`); Hằng ngày; Thành tựu (check first what `b9b2e8b9` already brings); PK.
2. Bag: drag worn things out of `heroPanel.ts` and bag things onto worn places (the bag already accepts worn and chest things), gold and silver lock, the most a pet can take of growth potions. "Trực tiếp đặt vào túi tiện dụng" needs `setTbagDire`, which the server lacks. The item thread was told to remove the side bags; ask there before working on `sideBag.ts`.
3. Group search ("Mời nhóm", `openGroupPlatform`), 6 grey settings, missing tabs of Cách chơi and Trợ giúp (`../acceptance.md`).
4. Exact layouts of the windows below.
5. A proposal to Phan for guild prices and limits: none found in client texts, code or data.
6. Kết bái: no server side. Hôn nhân is done, see `../marriage-system.md`.
Nạp stays off on purpose.

## Measured in the original?
Files in `~/Library/Caches/mcgame-client-web/original/<Name>/` (`layout.json`, pictures).
| Window | Measured | Rebuilt at those places |
|---|---|---|
| Nhóm (`GroupPanel`, 310x290) | yes | no |
| Giao lưu (`IMPanel`, 440x415) | yes | no |
| Bang (`GuildPanel`, 480x354) | yes | no |
| Cách chơi (`GameIntroPanel`, 650x450) | yes | no |
| Thiết lập, Trợ giúp, Xếp hạng | no | no |
Nhóm, Giao lưu, Bang, Cách chơi and Thiết lập work, but were never tried on the real server by this thread.

## Tools
- Measure: `cd client-web && node tools/original/look.mjs <PanelName>` (needs client-demo on 5174, one run at a time).
- Copies of my scripts: `~/Library/Caches/mcgame-client-web/tools-panels/`. `lay.py <Name>` prints a layout; `win11.mjs <picture> <script>` draws a window with sample data from a dev server on 5199. `ship.sh`, `tree.sh` and `commit.sh` check a clean copy of HEAD plus the named files, then commit; they hold the path of the old scratchpad, so change it first.

## Traps
- A dev server left running blocks the builds of everyone (vite lock). Start it briefly and stop it.
- `BagPanel.as` is only a stub; use the measured layout.
- "Đổi điểm thưởng" in the shop is plain text in the original, not a button.
- In `client-web/src/ui/original.ts`, `showWindow` moves other windows aside. A small box over a window is appended into it, as `numberBox.ts` does.

## Uncommitted
None of this thread. Changed files left in the folder belong to others.
