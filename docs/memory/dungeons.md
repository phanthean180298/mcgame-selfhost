# Dungeons walked by hand (Phụ bản)

30 December 2026. Six dungeons are in code: Kho Báu Đại Mạc, Mê Huyễn Động, Lục Tiên Cảnh, Liệt Diễm Thâm Uyên, Trở Về Lang Huyệt, Quỷ Hút Máu. None was tried in the game yet. The sweep (tab "Auto phụ bản") is a separate way to the same prizes and shares the three runs a day.

## Where things are

| What | File |
|---|---|
| Maps, quests, bosses, gate person, level | `internal/application/dungeon/plan.go` (a new dungeon is a new row) |
| The five later dungeons: people, gates, things, with what was chosen | `internal/application/dungeon/floors.go`, `spots.go`, kinds in `things.go` |
| Gates, doors, gifts, touched things, examiners | `handlers/activity/dungeon_things.go` |
| Troops and health | `internal/application/combat/dungeon_boss.go` |
| Goals the data lacks | rows 9033 to 9066 of `data_tbl_quest_require`, gifts 3691 and 3692 of `data_tbl_quest_award`, live script `docs/database/live-data/2026-12-30_dungeon_goals.sql` |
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
- Each fight pays once in a walk, the share of one fight in the table of the sweep, and a walk pays for no more fights than the sweep has (6 or 7).
- Things that wait on an empty map in the data are shown with own numbers from 780000. They are the same for everybody and always visible; whoever may not use one is told why.
- A thing to pick up or touch works once in a walk for each member, and only while a quest asks for it.
- Whoever stands in the dungeon without an open walk is sent home.
- Through a gate that leads to the same map the leader takes along only members on that map.

## Chosen, not in the data

- Which of the exits 1422, 1779 and 1423 leads where (note in `gate_targets.go`).
- All groups of a channel share the maps.
- The funeral people 898 to 908 (creature 204, level 150) do nothing yet.

The five later dungeons:

- Most places of people, 10 crystals, 20 soul flowers, 10 mushrooms, 10 goat wolves, a messenger at each entrance who leads out (Quỷ Hút Máu uses its own gate 1743).
- Quests 3987 (sow 20) and 3988 (find 15 chickens) count touched things.
- Lục Tiên Cảnh: one of the five doors is right, changing with the hour in which the walk began, because the data does not say which key fits which door. Chìa Khóa Vạn Năng opens any door and is used up. Each right answer to an examiner gives one of the ten shells, with questions of the maze.
- Hidden quest 3818: its stone (1998) had no source and Đóa Hoa Hồng (1977), which quest 3820 asks for, neither. 3813 now gives the stone, 3818 the flower.
- Left out, because numbers or prizes are missing: guards and patrols of Liệt Diễm (1562, 1565), its flying witches (1582), false wolf witches (1064), Heo Rừng Vương (1040), the paradise behind the mosquitoes.

## Strength of the bosses

Phan chose on 30 December 2026: the health of the handbook boss of the same level (`internal/application/combat/dungeon_boss.go`). All troops of Kho Báu are level 60: each boss 97,620, the seven strong helpers of Pharaoh Cabu III 58,572. Before it was 1.55 to 1.93 million and 129,000 to 215,000. Ordinary monsters (6,700 to 11,700), attack and defence are unchanged. A new dungeon needs its row there, a test checks it.

The five later ones, approved the same day. Troops: one leader and nine monsters of the same dungeon where the data has none.

| Dungeon | Level | Boss | Strong helper or small boss |
|---|---|---|---|
| Mê Huyễn Động | 55 | 69,060 | 41,436 |
| Lục Tiên Cảnh, Phù Thủy Phương Đông | 90 | 492,660 | 295,596 |
| Lục Tiên Cảnh, Phù Thủy Tà Ác | 95 | 612,000 | 367,200 |
| Liệt Diễm Thâm Uyên | 95 | 612,000 | 367,200 |
| Trở Về Lang Huyệt | 100 | 750,000 | 450,000 |
| Quỷ Hút Máu | 120 | 1,554,000 | 932,400 |

## Not built

Thế Giới Số: no approved numbers. Trấn Ma Tháp needs level 200 and stays closed.
