# Đoạt Bảo Kỳ Binh (Đấu Trường Đoạt Bảo)

Event code `treasure_arena`, Saturday 19:00-20:10, level 40, map 101, NPC 47 in Đông Huyền Thành. Code: `internal/application/treasurearena`, handler `handlers/activity/treasure_arena.go`.

## Rules

| Rule | Source |
| --- | --- |
| Saturday 19:00 to 20:10, level 40 | handbook |
| In and out freely for 15 minutes, then nobody gets in; who is beaten cannot return | text of NPC 47 (cut off in the data) |
| A loser is only taken out, and leaves the map right before the prizes appear | Phan, 30 Dec 2026 |
| The prize list is edited on the admin page | Phan, 30 Dec 2026 |
| No fight before the doors close | chosen |
| Prizes appear when one player is left, or 10 minutes before the end | chosen |
| An arena with fewer than 2 players at the closing is off | chosen |
| Away from the map for 2 minutes after the closing = out | chosen |

- Until the prizes come a loser stays and watches. The chests appear only after every loser has left the map (one in the closing scene of a fight is asked again each second).
- Every channel has its own arena and its own chests.
- Whoever still stands when the prizes come has won (`treasure_win`, achievement 4016). A fight still running then is decided first.
- After the last chest, or at the end of the hour, everybody goes home. A server restart in the middle ends the arena.
- `pk.Handler.SetBattlefield(mapID, field, refusal)` holds one rule for each event map (Tula 78, this one 101).

## Prizes

`/dashboard/gifts`, table "Đoạt Bảo Kỳ Binh: quà trong rương" (`treasure_arena`): thing, count, level of material, number of chests. It counts for the next chests without a restart. At the start: Kim Loại, Gỗ, Ngọc, Vải Thô, Lông Thú, for each 3 chests of 5 at level 4 and 1 chest of 2 at level 5, so 20 chests. These numbers are chosen, the original names high materials without any. Things are bound.

Not built: divine pets, orange gear (the original names them without shares) and the guard creature 890. The table takes items only. Achievement 4017 stays off for that reason.

## Live data

`supabase/seeds/event_schedule.sql` (adds the event), `docs/database/live-data/2026-12-30_treasure_arena_achievement.sql`. Not tried in the game yet.
