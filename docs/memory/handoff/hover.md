# Handoff: hover tips, power windows, old client with the new frame (25 Dec 2026, 21:10)

From the thread "thread hover". Work goes on in "Hoàn thiện game và đẩy lên git".
Rule from Phan: "không cần vẽ lại, tôi chỉ cần thay cái khung, còn layout của các box giữ nguyên", and every feature of the original must be open in client-web. Only the frame and the font differ.

## Done (committed)
- Hover tips in every window: `../client-web-hover.md`. Tips for gear extras: `db0bf1a0`, `ae4495df`, `f790964d`, so the line "Not told yet" there is partly old.
- T.phú pet (event 35) and Túi Thiên Phú: `ab723213`. `ui/talentPanel.ts`, `talentBag.ts`, `talentParts.ts`, `game/petTalents.ts`.
- Ấn chương (event 26), four pages: `0ea87ea9`. `ui/medalPanel.ts`, `game/medals.ts`.
- Both were built for 5191 at `0ea87ea9`. Unit tests pass, and both were pressed through in a browser with sample data. Neither was tried with a real character.
- Tables and pictures of both come from `node tools/pack/power.mjs` in `client-web` (`tools/pack/power.ts`, into `art/data` and `art/power`). A fresh machine must run it, or the windows do not open.

## Half done
Nothing. No code was started for the windows below.

## Left
Event windows, each at the places `look.mjs` measures; none of these is measured yet.

| Id | Window | Original | Server |
|---|---|---|---|
| 39 | Ấn thạch | `StoneSealPanel.as`, `StoneSealBoreCanvas.as` | `handlers/stoneseal/`, rules in `../medals-seals.md` |
| 64 | Ma tâm | `MonsterHeartPanel.as` | calls `initMonsterHeartData`, `upgradeMonsterHeartItem` and others |
| 66 | Pha lê | `MagicCrystalPanel.as` | `initMagicCrystalData`, `MagicCrystalActive`, `MagicCrystalUp`, `MagicCrystalAddPower`, `MagicCrystalRecovery`; `../magic-crystal.md` |
| 68 | Cầu hồn | `QiLingPanel.as` | `getQiLingProp`, `updateQiLingProp`, and the ChongZhu calls, in `handlers/item/spirit_forge.go` |

Then:
- Small text with the build (short hash and time) in Thiết lập or a corner of the sign-in screen. Idea: `define` in `vite.config.ts`; `make client-build` builds in `…/source/<hash>/client-web`.
- The parts that still say "chưa có trong bản mới": search that text in `client-web/src`.
- "Luyện" said "chưa có" in a picture from Phan at 16:46. I did not check it again after the later commits.

## Old client with the new frame: http://127.0.0.1:5174/?goc
- Finished. It stays as a second way to play and as the reference. The coordinator asked to keep it as it is.
- Frame B stands outside the original window of 887 symbols; inside is the original. `?goc&khung=goc` gives the original frame, `?goc&icons=goc` the pure original.
- Code: `client-demo/src/player/flash/frame.ts`, `skins/index.ts`, `skins/rim.webp`, `skins/sharp/`. This is newer than the section "Client cũ" in `../client-web.md` where the two differ.
- `client-demo/` is NOT in git. The copy from before frame B is in `~/Documents/mcgame-art/client-demo-truoc-khung-b/`.
- Faults seen when pressing the buttons there: 59 (Bí cảnh) throws and shows nothing; 51 and 79 open with a binding error; Kính Hỷ opens but three calls answer "method not found"; VIP lacks `onInitPmData`. Not tried: quest window, talks, PK, flying, 68.

## Traps
- Changing any file in `client-demo/` reloads the page of whoever plays there.
- Several threads commit in the same folder. Use an index of your own (`GIT_INDEX_FILE`), and try again on "cannot lock ref 'HEAD'". After that error nothing is committed, so look in `git log`.
- Such a commit leaves the working copy of shared files behind. `git diff` can then show finished lines as removed: do not commit those files whole.
- A box laid over a window (`.medal-side`) must let presses through, or it shuts the tabs below it.
- The server refuses with an empty answer and sends the reason as a note of its own. An empty answer is not a success.
- The server treats a medal of quality 4 as rare and never breaks it up.
- In the original, breaking medals up asks for the second password (`unlockMoney`) first. client-web does not ask.
- Signing in again right after leaving gives "account already online": wait about 20 seconds.

## Uncommitted files
None of mine. In the folder and not mine: `petSoul.*` with its lines in `data.ts`, `session.ts`, `petData.ts` (Ma Hồn, half done), and server files under `combat/`. `eventWindows.ts` differs from the last commit only in one import line.
