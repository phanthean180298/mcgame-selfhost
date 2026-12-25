# Handoff: equipment, workshop and event windows (25 Dec 2026, 21:20)

Work goes on in the thread "Hoàn thiện game và đẩy lên git". This was the thread "Kiểm tra toàn bộ hệ thống trang bị".

## Test160 showed 340% (Phan 20:17): a fault, repaired in the code, NOT live

- Right value: 10% for each of Tăng STVL, Tăng STMP, Giảm STVL, Giảm STMP. All of it comes from the war sprites (four of the eight at level 10 give 2.5% each).
- Cause: `buildPlayerParticipant` in `internal/application/combat/encounter.go` added the bonuses to the character in the cache, which every part of the server shares. Each fight since signing in added them once more. Test160 signed in at 17:52 and had begun 33 fights when Phan wrote: 10 + 33 x 10 = 340.
- It was not only the window. From the second fight on, the fight itself used the grown numbers, so damage given and damage held off were both too high. Numbers of fights from the running server, such as the lag or balance checks of today, may be wrong for this reason.
- Signing out removes these four. The five attributes (strength and so on) from gear and features were added to the stored attributes in the same way, and those are **saved**.
- Repair: the fight works on a copy. The code is in `e24860ce` (committed together with the work on monsters), the test in `eb9707f3`. Test `fight_keeps_stats_test.go` failed before (20 in the second fight) and passes now. The server needs a build and a restart.
- Test160 has no gear with attributes, so its saved numbers are clean.

**Saved numbers still wrong in the database (nothing changed by this thread):**

| Character | Strength now | Gear adds | Added too often | Right strength |
|---|---|---|---|---|
| 175 PeakChienBinh | 12742 | 546 now | about 23 times (the gear changed in between) | 174 |
| 176 PeakXaThu | 4059 | 556 | 7 times | 167 |
| 187 PeakKiem120 | 4023 | 556 | 7 times | 131 |

Agility, stamina, intelligence and spirit are wrong in the same way. The right value is the start value of the class in `data.data_tbl_class` plus level minus 1. Correct them only after the repaired server runs and while they are signed out; peak1 to peak3 need the coordinator's or Phan's word first. `player.character_attributes` of all other characters was read and is right. Fights measured with `bin/peakchar` read the stored attributes, so results of these three after they were spoiled are too good.

## Done

- `9eae56da`: Chế tạo (six tabs), Cải tạo cánh as its own window, Sản xuất, at the places of the original.
- `355c2ac4`: the bag folds out at the right of the workshop.
- `84ef5781`: Đố vui works, but was not yet compared with the original's places.
- State and known differences: section "Chế tạo, Cải tạo cánh, Sản xuất" in `docs/memory/client-web.md`. All of it was tried with made-up data and pictures only, never on the real server.

## Left, in this order

1. Phan this evening, not begun: "Fix lại phần tiền tố các trang bị cho đúng với source gốc / không phải loại trang bị nào cũng có tiền tố, màu thần khí phụ đang bị sai, / hiển thị sao của pet đang bị sai!!!"
2. Phan this evening, not begun: "thêm vào luyện pet phần mở rộng để dễ chọn các item như chế tạo, phần suggestion list hiển thị ở dưới ô chứ k phải back hẳn ra vùng ngoài như hiện tại". The bag of the workshop to reuse is `client-web/src/ui/workshopBag.ts` (`sideBag`, `SHELVES`); it needs `put`, `forget` and `isPutting` as in `bench.ts`, and `widenWindow` from `original.ts`.
3. Đố vui: compare with `QuestioningPanel`.
4. Mê trận (`MazePanel` and five more), Kiếp nạn (`NineBossPanel`), Thẻ bài (`CardGamePanel`), Tiêu trừ (`XiaochudasaiPanel`), Khóa học (`texunkecheng`): not begun. One line per window in `client-web/src/ui/eventWindows.ts`.
5. "Thăng cấp cánh" is missing on the server.

Waits for Phan: the plan for trying the workshop on the real server (new character, each button once, about ten actions, no fights), and the price of the automatic purchase of Bụi Vô Hạn.

## Facts for Mê trận

- Calls: `getMazePreDate` gives `{preData:{cost, enterNumRemain, refreshNumFree, level}}`; `refreshMaze`, `enterMaze`; `getMazeData` gives `{actNum, skipNum, recoverNum, currentIndex, mazeBuff, "<cell>":true}`; `mazeConfirm`, `mazeSkip`, `mazeLeave`, `mazeRecover`, `mazeBuySkipNum`, `mazeBuyRecoverNum`, `answerMazeQuestion({rightNum})`.
- Callbacks: `updateMazeInfoData`, `showMazeDiscPanel({type})`, `showMazeQuestionPanel({question, answerNum, rightNum, totalNum})`, `leaveMaze`.
- The board is 6 x 9 on maps 2007 to 2009; the gates come through `onCreateSceneItems` with ids 900000 + cell. The server leaves out the shop and the lottery.

## Traps

- Phan's rule above all: windows keep the original's layout, sizes, tabs and colours; only the frame and the font differ.
- Measure an original window with `cd client-web && node tools/original/look.mjs <PanelName>`; pictures and `layout.json` go to `~/Library/Caches/mcgame-client-web/original/<PanelName>/`.
- `.original .area > .scroll` has height 100%; override it for boxes that do not fill the area.
- The faint pictures behind the slots cannot be read before signing in, so they are missing.
- Any code that calls `ApplyEquipmentBonuses` must do so on a copy of the character.

## Uncommitted files

None of this thread.
