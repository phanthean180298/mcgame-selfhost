# Dungeons walked by hand (Phụ bản)

30 December 2026. Kho Báu Đại Mạc is in code. Not yet tried in the game. The sweep (tab "Auto phụ bản") is a separate way to the same prizes and shares the three runs a day.

## Where things are

| What | File |
|---|---|
| Maps, quests, bosses, gate person, level | `internal/application/dungeon/plan.go` (a new dungeon is a new row) |
| Open walks, entry thing, three runs a day, one prize per boss | `internal/application/autotask/walk.go`, saved in the `auto_task` record |
| Quests that open again with each walk | `internal/application/quest/dungeon_run.go` |
| Gate, group, fights, prize, sending out | `internal/presentation/rtmp/handlers/activity/dungeon.go` |
| Menu of the gate person | `handlers/npc/team_events.go` (`dungeon_enter`, `dungeon_guide`) |
| Where the gates lead | `internal/application/scene/gate_targets.go` |

## Rules

- Level 60, one Nghi Thức Thạch Bản (293) for each member. It is taken when a walk opens. An open walk lasts 24 hours and may be entered again without paying until its last quest (1463) is done.
- The leader opens for the group. If one member lacks the level, the thing or a run, nobody goes in and nothing is taken; the message names the person. A member may go in alone when the leader is already inside.
- Only the leader starts a fight when both stand on the same map. A fight needs somebody in it whose quest still hunts one of the troop.
- A new walk drops unfinished quests of the last one. Quests of an open walk count from its start, not from midnight.
- Each boss pays once in a walk: 2.8 x the basic experience of the level, the share of one fight in the table of the sweep.
- Whoever stands in the dungeon without an open walk is sent home.
- Through a gate that leads to the same map the leader takes along only members on that map.

## Chosen, not in the data

- Which of the exits 1422, 1779 and 1423 leads where (note in `gate_targets.go`).
- All groups of a channel share the maps.
- The funeral people 898 to 908 (creature 204, level 150) do nothing yet.

## Strength of the bosses

Phan chose on 30 December 2026: the health of the handbook boss of the same level (`internal/application/combat/dungeon_boss.go`). All troops of Kho Báu are level 60: each boss 97,620, the seven strong helpers of Pharaoh Cabu III 58,572. Before it was 1.55 to 1.93 million and 129,000 to 215,000. Ordinary monsters (6,700 to 11,700), attack and defence are unchanged. A new dungeon needs its row there, a test checks it.

## Not built

Lục Tiên Cảnh, Mê Huyễn Động, Liệt Diễm Thâm Uyên, Trở Về Lang Huyệt, Quỷ Hút Máu, Thế Giới Số: their data lacks troops or boss levels. Trấn Ma Tháp needs level 200 and stays closed.
