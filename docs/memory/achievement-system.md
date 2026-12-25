# Achievements (Thành tựu)

Server part since 25 Dec 2026. 566 achievements, 739 requirements in the original data (some belong to achievements that are switched off). 505 achievements can be finished; the other 61 are listed below.

## How it works

- `player.achievement_facts(character)` reads what the save already knows (level, gear, pets, quests, titles, tower...) as `fact = number`.
- What the save does not know is counted in memory (`tally.go`) and saved to `player.achievement_counts`: kills, won fights, used items, fish, weddings, event places. Only monsters a rule asks for are counted, so a fight costs nothing.
- `rules.go` and `rules_world.go` say which fact each requirement (id of `data_tbl_achievement_require`) needs.
- `Check` runs at login and about every 2 minutes for everybody online, one after the other (60 to 170 ms each). A requirement met once stays met, even if the item is sold later.
- Events count from the day this went live. Older kills, fish, medicine and so on were never saved.
- Rewards are written only in the texts of the original, so they stand in `rewards.go`. A reward is taken once (guarded in SQL). A full bag refuses before anything is taken.

- `data_tbl_achievement.award` is the number of points (`achPnt`), not a reward. An achievement with `is_award` 2 whose name matches exactly one title gives that title.

## Calls

- Login: `achieveLog[achievementId]` = time in ms, `achieveReqLog[requirementId]` = {done, progress}, `takeAchieveAwardLog[achievementId]` = 1, `achPnt`.
- `getAchieveAward(achievementId)` answers {flag, aid}; `updateAchieveAwardLog({aid, num})` follows.
- `onUpdateAchieve(2, requirementId, {done, progress})`; `onUpdateAchieve(1, achievementId, {done, achPnt})`. The second shape is ours: the decompiled client does not show the original one.

## Structured rewards (columns, all empty today)

`data.data_tbl_achievement` now has three nullable columns: `reward_type SMALLINT`, `reward_id INTEGER`, `reward_qty INTEGER`. Migration `supabase/migrations/20260505081133_add_achievement_reward_columns.sql`. All existing rows have NULL — new claims with `reward_type` set will dispatch through `handlers/achievement/rewards.go::grantStructuredReward` after the existing flow completes.

Reward type registry (constants in `rewards.go`):

| `reward_type` | Action                                                                                    |
|---------------|-------------------------------------------------------------------------------------------|
| `1` (money)   | `char.Money += reward_qty`, char saved, `onAddMoney(charID, "money", qty, balance)` push |
| `2` (gold)    | `char.Gold += reward_qty`, char saved, `onAddMoney(charID, "gold", qty, balance)` push   |
| `3` (item)    | `itemService.AddItemToSlot(reward_id, reward_qty, ItemTypeQuest, SlotTypeBag)` then `onAddItem` + `onAddCharactorSlot` |
| `4` (title)   | `titleService.GrantTitle(reward_id)` then `SendTitleGrantedCallback` (only if newly added) |

## Not counted yet

| Achievements | Why |
|---|---|
| 1008 all guild skills at level 10 | the number of guild skills is not in the data |
| 1034 Tinh Quang set | the item ids of the set are not known |
| 2035-2038 pet from the mysterious merchant | purchases there are not counted |
| 2044 orange pet from a list | the list stops at a pet that was not found (Kim Dực Chu Linh) |
| 3009-3011 guild materials | giving materials is closed |
| 3028-3031 PK points | PK points are not saved |
| 4011-4015 Achilles arena | the arena is not built |
| 6013 Cỏ Nữ Thần | the item is not in the data |
| 6034-6036 decorations in the wedding hall | not counted |
| 6054-6057, 6060 fishing contest | the contest is not built |
| 6061, 6062 Túi Tiện Dụng | the bag has no function |
| 6073 sworn friends | not built |
| 6104 "Siêu Cấp" star palace | the score for this mark is not known |
| 6162 cheering at Đông Huyền | not built |
| 6201 kept floor in Ảo Cảnh | not counted |
| 6224, 6226 gear of round 7 and 8 | how the round is stored is not known |
| 6401-6408 Mạo Hiểm Bí Cảnh, 6410-6412 Huyết Chiến Cổ Bích | not counted |
| 6415-6420, 6423, 6432-6437 pet fight groups | ranks per group are not counted |

Rewards the data does not name: 6066 (title "Giáo Sư Biết Tuốt" is not in the title table), 6248.

## Read by us, for Phan to confirm

- "Đấu Trường Giác Đấu" (requirements 151-157) counts fights in the PVP rooms.
- "One more bag" and "one more bank" mean two or more; pet places 7, 30 and 60.
- Requirement 35 asks 12 orange pieces worn.
- The named pets of requirements 307-319 count in any colour, because the text names none.
- 6213 counts won fights against stones in Quảng Trường Kỳ Thạch; 6219 only mines beaten in a fight, not those that blow up in a chain.
- Tower 333-336 ask floors 181, 190, 230 and 280.
