# Awakening (Giác Tỉnh)

- Service `internal/application/awaken/`, state key `awakening`, stats are the sum of all awakening rows from 1 to the current level (as in `AwakenPanel.as`). The level and points are saved by `player.upsert_character_awaken_progression` (before 25 December 2026 they were never saved).
- A talent (`data_tbl_awakening_skill`) swaps a class skill for `ex_sid1..3` of the learned skill row, by talent level. The client then sends the new id in battle; `handlers/combat/awakened_skill.go` traces it back to the learned skill. Before 2026-12-24 such a skill was refused in every battle.
- One talent can cover two skills (`skill_code_name` with `|`); every code is stored.
- Balances and stats are pushed after a try, refusals are shown.
- Guesses kept from before: 1% more chance per failed try, 10 gold per missing item.
- Client-web: `awakenPanel.ts` (since 29 December 2026). A lost try answers `success: false`, so it is asked with `session.askPlain`, not `ask`. The +10% of the original's birthday event (flag 19) is not shown, because the server does not add it.
