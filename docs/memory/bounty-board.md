# Bounty board (Nhiệm vụ treo thưởng)

Server: `internal/application/quest/bounty_board.go`, table `player.character_bounty_boards`. Client: `client-web/src/game/bounties.ts`, `src/ui/bountyPanel.ts`. NPC type 13.

- Ten bounties a day that fit the level, class and gender. A taken one leaves its place empty (null in `data`), so places keep their numbers.
- A banner (items 731, 1330 to 1333, 1335; the client sends 0 to 5) replaces the board, 4 times a day. The count is the daily count `xuanshang_refresh`, shared with "Hồi phục".
- At most 50 bounties are taken in a day (the owner, 30 Dec 2026): `takenPerDay`, daily count `xuanshang_taken`, also by hand. That is the board of the day and 4 banners, 10 each. "Nhận tất" in the window takes the board one by one.
- All 712 bounties are white in the data. The color belongs to the offer: it multiplies experience and money by 1, 2, 8, 12, 20 (`CALLBOARD_AWARD_NUM`) and is kept in `colors` until the quest is done.
- A finished bounty can be taken again on a later board.
- Fixed on 25 Dec: a colored banner was used up and gave an empty board, the plain banner took a white one, places shifted after a take, `ConsumeItemByTemplateID` could take a piece of equipment with the same number.
- The goals come from the quest data (`GetInitialObjectives`); before 25 Dec every bounty got invented goals that could not be finished.
- 1 bounty token (item 1407) for the 553 that promise it. The 2 random materials are left out (no list, no odds).
