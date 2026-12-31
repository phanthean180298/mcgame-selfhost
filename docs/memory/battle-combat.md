# Battle & Combat System

## Battle System

Turn-based combat with action constants: ATTACK=-10, DEFENCE=-20, ESCAPE=-30, TIMEOUT=-40, SKILL=-50, ITEM=-60, CATCH=-70, POSITION=-80, RETURN=-90, PET=-100, AUTO=-110.

Battle Position Grid (5x4, 20 positions across 4 rows):

- Row 0 (Enemy Characters): positions 4, 2, 0, 1, 3
- Row 1 (Enemy Pets): 9, 7, 5, 6, 8
- Row 2 (Player Pets): 18, 16, 15, 17, 19
- Row 3 (Player Characters): 13, 11, 10, 12, 14
- Enemy side: 0-9, Player side: 10-19

Skill Target Types (12): SELF=1, SELF_PLAYER=2, SELF_PET=3, ENEMY=4, ENEMY_PLAYER=5, ENEMY_CRE=6, ENEMY_NOBOSS=7, TEAM=8, TEAM_PLAYER=9, TEAM_PET=10, ALL=11, PLAYER=12. Skill Area Types: V=1 (vertical), H=2 (horizontal), C=3 (cross), R=4 (random).

Battle Status Effects: NORMAL=0, DEFENCE=1, DIZZY=10, CONFUSION=20, SLEEP=30, POISON=40, FIRE=50, ICE=60, LIGHT=70, SILENCE=80, REBELLION=90, STONE=100.

Behavior IDs: Move=1 (300ms), Attack=3 (500ms), Die=4 (800ms), Hurt=5, Defend=6 (400ms), Skill/Item=7 (500ms), Back=10080 (300ms), TurnBack=10100 (100ms).

Action sequence per attack: MoveToTarget (bid=1) -> Attack (bid=3, includes tSObj.hHp) -> Hurt (bid=5) -> Die (bid=4, only if target dies) -> Back (bid=10080) -> TurnBack (bid=10100).

Battle command flow: Player selects actions for player + pet, builds command objects `{tid, action, id, level}`, queues in `_cmdAry`, and sends them in one `battleUpdateCmd(_cmdAry)` batch when both selections are ready. The client still has a 4-second send-delay gate, but `battleOnStart()` backdates `_newRoundTime`, so the first manual round can send immediately once choices are made.

Pet battle empty ping: the Flash client can emit zero-arg `battleUpdateCmd` round-start pings (`AMF0 body = 0x05`, transaction_id=0`) when a pet is present. The server should not synthesize defend commands from those pings. Empty pings should wait only while at least one live player character still owes a command; if no live player-character input is required, the server must advance the round with pending or server-generated commands so pet-only or already-lost states can resolve cleanly.

Pet battle follow-up: `BattleUpdateCmd` accumulates partial player-side command submissions in `Battle.PendingCommands` and waits until every alive `SidePlayer` character (pets excluded from this check) has a command before calling `ProcessRound()`. Pet commands are auto-generated server-side via `generatePetCommands()` in `turn_processor.go` if not provided by the client.

Battle action `PET=-100` is a player-side pet roster command, not a playback action. The client sends it from bag-panel pet summon and recall flows with `id=<pet instance id>`. The server must resolve that pet ID to a real owned pet and translate it into `onBattlePlayList` behavior IDs `BH_RETURN(15000)`, `BH_RETURNED(17000)`, `BH_SUMMON(16000)`, and `BH_SUMMONED(18000)`. Treating `-100` like a normal attack makes pet switching appear broken even though the wire command arrives correctly.

Pet switch playback also needs two follow-throughs the Flash client depends on: append a trailing `BH_TURNBACK(10100)` after the cast sequence so the player returns to idle, and push `onUpdatePet(petID, "state", value)` updates so `_core.battlePet` flips to the newly active pet (or clears to rest when the current pet is recalled).

When a queued attack loses its target because that participant was removed earlier in the round, the miss fallback must use `tid=-1` instead of the default zero value. Leaving the missing-target attack at `tid=0` makes the Flash client animate enemy slot `0`, which looks like an unrelated creature was targeted.

## Battle Flow

Start: Client walks on map, `cbom` RPC triggers random encounter, server creates Battle, sends `onBattleStart`. onBattleStart fields: `battleFieldId`, `nid`, `battleType` (1=PVE, 2=PVP, 3=Arena, 4=Boss), `mapId`, `battleData`, `guest`, `sneakFlag`.

Turn: Client sends `battleUpdateCmd`. Server accumulates live player-side commands until the round is complete, then calls `ProcessRound()`: generates NPC commands, sorts actors by Speed (descending), executes each command, generates action sequence, sends `onBattlePlayList`. The payload is an array of sequential action groups; actions inside the same inner array run together, and `BattleStage.nextActionRound()` waits on the `delay` value of the last action in that group before advancing.

Timeout turns must finalize through the same combat end path as manual rounds. If timeout processing produces a dead-all-players or dead-all-enemies state, the server must recheck `CheckVictory()`, persist `EndBattle(...)`, clear battle deadlines, and send the same `{end, type, result}` semantics as the normal `battleUpdateCmd` handler. Leaving timeout results as playback-only causes battles to stay active until disconnect even when the character is already dead.

End: When all enemies or all players dead. Server adds `{end: true, type: winner, result: 1}` (`type=1` for player win as truthy, `type=0` for enemy win as falsy), sends `onEndBattle`. After battle ends, the follow-up `onUPP` must use the same equipment/stat-feature bonus pipeline as normal character refreshes; rebuilding the payload from base stats makes boosted HP snap down to the unbuffed max after `battlePlayEnd`.

Participant (cList) fields: `id`, `type` (2=character, 12=creature, 39=pet), `name`, `side` (0=player, 1=enemy), `level`, `hpMax`, `hp`, `mpMax`, `mp`, `spMax`, `sp`, `battleId` (position 0-19), `resCode`, `attack`, `defense`, `speed`, `isAlive`.

State object fields (sSObj/tSObj): `hHp` (damage playback HP value), `rHp` (new HP after healing), `uMp` (new MP), `cri` (critical hit), `frontEff`, `skillEff`, `bullet`. The Flash client renders hurt popups as `oldHp - hHp`, so lethal overkill hits must send an unclamped display `hHp` value even though server-side participant HP still clamps to `0`.

## Skill System Backend Flow

The current backend skill-system slice is driven by seeded gamedata plus per-character ownership rows:

- `data.data_tbl_class.start_skill` stores pipe-delimited starter skill IDs per class. `internal/application/character/service.go` now learns those skills immediately after a successful character create by calling the existing skill service.
- `data.data_tbl_creature_skill` stores `(cid, position, sid)` rows for creature-template skills. `internal/gamedata/cache.go` exposes `GetCreatureSkills(cid)` sorted by `position`, and both pet contract flow and combat AI reuse that lookup.
- New pets still normalize slots through `ensurePetSkillSlots`, then the first five open slots are seeded from `GetCreatureSkills(templateID)`. Closed slots remain `-1`.
- Combat skill metadata still flows `gamedata.Manager -> application/combat.GamedataSkillAdapter -> domain/combat.SkillGetter -> TurnProcessor`.
- NPC AI skill-pool resolution now prefers creature-template skills from gamedata, and since 2026-12-25 monsters use them in every fight that has a boss; ordinary fights keep the basic attack. Rules, sources and the list per boss: `boss-skills.md`.
- Player `battleUpdateCmd` skill actions now pass through a `HasSkill` ownership check in the combat handler. Unknown player skills are rejected before turn processing. Pet skill commands are intentionally not checked there because pet skills live in pet property slots rather than `player.character_skills`.
- `skillLearnByClient` is Flash-responder based: the client expects a `Boolean`, not a map payload. Normal skill learn/upgrade now runs through `internal/application/skill`, preserves the learned-entry family by `code_name`, optionally reapplies `position`, and refreshes the client via `onSkillUpdate` plus `onMWeaponSkillUpdate`.
- Skill hotbar and auto-battle settings now round-trip across reconnects without a schema change. Character-side `interfaceData` keys persist under `player.characters.pm_process_data["interfaceData"]`, while active-pet battle settings persist in `player.character_pets.property`. Login rebuilds `interfaceData` from defaults plus the character bucket and the active pet bucket, `uif` saves generic interface keys, `skillSetUserBar` stores `stN/sidN`, `skillSetBattle` stores character `btN/bsN` or pet `btN/bsN`, and pet DTO `pi` now mirrors persisted `p6-p9`, `bs2/4/6/8/10`, and `bt2/4/6`.
- Combat skill playback now distinguishes close skills from ranged casts through `TBL_SKILL.type`-derived range metadata. Close skills (`type = 1`) approach the target for single-target playback, while remote/magic/support battle skills stay in place. The same range metadata also drives melee-vs-ranged row modifiers so remote physical skills are not penalized like melee attacks.
- Chiêu cận chiến (loại 1) luôn chạy tới mục tiêu (30/12/2026, Phan). Trúng nhiều mục tiêu: máy chủ đánh dấu `sSObj.near` ở lượt ra chiêu (`close_approach.go`), client tự chạy tới mục tiêu đầu rồi về (`walksUp`, `lunge` trong `arena.ts`). Mục tiêu đang bị phong tỏa: vẫn chạy tới, vung đòn, không gây gì. Hai bản bảo thạch của Xung Kích Chấn Động không có loại trong dữ liệu gốc, cho chạy tới như bản thường. Chỉ đổi hình, không đổi sát thương, tầm với hay phản đòn. Danh sách giữ trong `close_skills_test.go`.
- Random map encounters now pick `TBL_MAP_CREATURE` rows by rolling against each row's `[startRate, endRate)` range per enemy slot, so duplicate creatures remain possible and rare tail ranges are preserved.
- Battle loot now comes from `TBL_CREATURE_LOOT`, filtered by active quest `qid`, persisted immediately into inventory/pet storage during `EndBattle()`, and sent to each player only from the post-battle `battlePlayEnd` callback path.
- Scene player payloads now go through one enrichment path for `sceneLogin`, `sceneChange`, `createChars`, and room-changing `toMovable`: active-pet display data is attached consistently, `getCharStateClient` returns real normal/battle state instead of `0`, scene payloads include `inBattle` and `state`, and grouped players also carry `inGroup`, `isLeader`, `groupAfk`, and `mList`. Movement broadcasts (`udcp` / `udcr`) now include `mList` too, because the Flash client's `onCR` follow logic uses that chain to move grouped characters correctly.
- `TBL_SKILL` is split across several different concerns rather than a single combat-formula contract. High-confidence battle fields are `type`, `targetType`, `targetNum`, `areaAttack`, `useMp`, `useSp`, `useHp`, `buffId`, `buffRate`, `buffRound`, and `attackNum` (`attackNum` = how many attack-play / damage-hit repetitions the skill should perform; each play deals damage once, and combat now repeats skill-hit playback/damage from it until the count is exhausted or the target dies); learn/progression fields include `reqLevel`, `reqClass`, `reqCL`, `price`, `expSkill`, `dexSkill`, `costGuildContrib`, `gold`, `guildDevExp`, `guildDevMoney`, and `useEnv`; pet/special-case fields include `creKind`, `scriptReqL`, `restoreSid`, `restoreStoneSid`, `exStoneSid`, `useItemId`, and `useItemType`. Fields like `multiAttack`, `element`, `exSid1/2/3`, `useItemNum`, and `isTest` still need deeper evidence before they should drive new server behavior.
- Battle skill-name display uses `sSObj["skill"]`. The Flash client handles `GamePredef.BS_SKILL` inside `BattleCreatureView.battleState()`, forwards it through `BattleStage.showSkill()`, and renders it with `SkillCanvas.flash()`. Server-side skill playback should keep the name on the opening action of the skill sequence so close-range skills flash their name reliably too.
- Skill playback now uses category-aware visuals: physical skills serialize attack behavior (`bid = 3`) instead of the generic magic-cast behavior, while magic/support skills stay on skill behavior (`bid = 7`). The live client battle-state path clearly consumes `frontEff`, `attackEff`, `skillEff`, `bullet`, `gfe`, and `gbe`, but current evidence still does not prove live battle-state handling for `buffEff` or plain `backEff`.
- Battle effects are also gated by the player setting `interfaceData["he"]`: login applies `useEffect = !GLOBAL_SETTING["he"]`, `BattleStage.useEffect` sets `CreatureView.LOAD_EFFECT`, and the effect loaders early-return when that flag is off. Missing battle effects can therefore be a client setting issue even when the server payload is correct.
- The previous short placeholder defaults such as `3004001` and `3001002` are not reliable battle-effect asset IDs. A real captured battle payload uses `attackEff: 2080130010008`, so the server now uses that observed encoded ID as the conservative default for physical hit playback and stops inventing default `frontEff` / `skillEff` / `bullet` IDs.
- `BattleStage` applies `sSObj` to the source view and `tSObj` to the target view. If a hit effect should appear on the target, it must live on `tSObj`; putting it on `sSObj` makes the client render it on the attacker.
- Skill targeting must treat client `tid` as either a participant ID or a battle position. Normal attacks already had that fallback, but `TargetResolver.ResolveTargets()` originally did not, which let skill commands like `tid: 0` fall through to random enemy selection. The resolver now falls back to `GetParticipantByPosition()` when numeric position lookup is needed.
- `exp_skill` / `dex_skill` are only what learning a skill costs. Until 2026-12-25 they were wrongly used as damage. The size of a skill comes from its text now, see "Skill effects from the texts".

## Battle Animation Effects

Effect constants (in `internal/domain/combat/battle_effect.go`): `BS_FRONT_EFFECT` = `"frontEff"`, `BS_ATTACK_EFFECT` = `"attackEff"`, `BS_SKILL_EFFECT` = `"skillEff"`, `BS_BULLET` = `"bullet"`, `BS_GLOBAL_FRONT_EFFECT` = `"gfe"`, `BS_GLOBAL_BACK_EFFECT` = `"gbe"`.

Database table `data.data_tbl_skill_effect`: columns `id`, `skill_id`, `cast_effect` (default 3000001), `hit_effect` (default 3001002), `bullet_effect` (default 0), `aoe_effect` (default 0), `buff_effect` (default 0).

Effect resource ID ranges: 3000001-3000999 (Attack), 3001001-3001999 (Hit/impact), 3002001-3002999 (Buff), 3003001-3003999 (Bullet), 3004001-3004999 (Cast/front), 3005001-3005999 (Back).

Client callback format (`onBattlePlayList`): Actions contain `sSObj` with `frontEff` and `bullet` fields, and `tSObj` with `skillEff` and `hHp` fields.

## BattleService (Background Worker)

Runs two tickers: Check Ticker (every 5s) calling `checkTurnTimeouts()`, and Cleanup Ticker (every 1m) calling `cleanupStaleBattles()`. Config: `TurnTimeout`: 30s, `CheckInterval`: 5s, `StaleTimeout`: 10m, `CleanupInterval`: 1m.

API: `SetTurnDeadline(battleID, playerID)`, `ClearTurnDeadline(battleID, playerID)`, `ClearBattleDeadlines(battleID)`, `GetRemainingTime(battleID, playerID)`, `GetStats()`, `OnRoundProcessed()`.

## Damage Formula

Damage calculation in `internal/domain/combat/damage.go` uses all character combat stats:

1. **Dodge**: `clamp((defender.Dodge - attacker.Hit) / 100, 0, 0.5)`
2. **Base damage**: `attack * multiplier + skill.BaseDamage`; the 2% a level of the old source was removed by Phan on 30 December 2026, the gap of levels counts instead (`level_gap.go`, approved 30 December 2026): a monster more than 10 levels above takes half from characters and pets and deals double to them. Healing, share-of-health damage and poison pass the cut; handbook bosses with measured hits do not double; nothing for lower monsters or between players, no source
3. **Defense penetration**: attacker Defy minus defender ResiDefy (max 80%)
4. **Defense reduction**: `C / (C + effectiveDef)` where `C = 300 + level * 5`
5. **Final factor**: `1 + (attacker EnhPhyHurt or EnhMagicHurt - defender PraDef or PraMagDef) / 100`
6. **Damage reduction**: `-ReduceHurt1%` or `-ReduceHurt2%` (max 75%)
7. **Critical**: `clamp((crit - resiCrit) / 100, 0, 0.5)` -> `damage * (1 + critDmg/100)`
8. **Variance**: `* [0.9, 1.1]`, floor 1

**Combo** (`chain_blows.go`, since 2026-12-30, asked for by Phan): after every blow that lands the chance `min(attacker.Combo / 100, 100%)` is rolled again.

- Plain attack of a character or a pet: 11 blows at most (player wiki, page Battle Stats), each a whole plain attack. Full strength is the word of Phan (30 Dec 2026), no source gives a number (it was 60%).
- Hồng Liên Xung Trảm (6087 to 6096): first blow and growth come from the skill text (`chain_growth.go`; level 10: 0.8, then +0.4 each). 11 blows at most, 12 only above 120 chain (Phan, 30 Dec 2026: 100 and 120 both give 11), 13 from 125 (Phan's memory); table `rate_chain_blows` (`blow_limits.go`) on the page "Tỉ lệ", where plain attacks, counters and long pet skills have a row of their own with 11 at any chain. 11 blows are 30.8 times the attack, 13 are 41.6.
- Three magic skills of pets chain blow after blow too, 11 at most, each at full strength (asked by Phan, 30 Dec 2026; `longChains` in `chain_growth.go`): Nhịp Đập Trái Tim (11 blows: news.yeyou.com, 2011-03-16), Quyến Luyến Không Rời (three targets, one roll for all) and Sáng Thế Chi Phá, with their gem forms. The official page of the rabbit says a chained Nhịp Đập is stronger but gives no number, so no growth is built in.
- A chained area skill (Quyến Luyến Không Rời) chooses its targets anew for every blow (Phan, 31 Dec 2026; `chain_targets.go`): survivors stay, others of the same row take the places of the fallen, and when the row is empty it goes where a new cast would go. It also chains on when only one target stood at the cast.
- Every other chain, and the chain of a counter or of a skill struck back, goes on with whoever stands nearest when its target falls (Phan, 31 Dec 2026; `nextInChain`). The number of blows stays. It goes only where the skill may be aimed. The last one struck may counter. Monsters still stop at the fallen one; whether they go on too waits for Phan.
- Other skills that chain, of characters and pets: one more blow at 100% (Phan, 30 Dec 2026; it was 60%). Monsters: one more blow at 60%, as before.

**What the client is told of a chain** (30 Dec 2026): the first deed of every blow after the first has `sSObj.chain` (1 for the second blow, and so on). The three long pet skills also send `sSObj.skill` again, so the name shows with every blow. On several targets each blow is a cast and a step of hurts of its own (`playback_rounds.go`); before, all blows of an area chain were shown at one moment.

**Counter-attack**: After all damage, chance = `min(defender.Counter / 100, 100%)` for defender to strike back at 100% of a plain attack (monsters 50%), after physical and magic blows alike, and after an area skill only by the one it was aimed at, once the skill is done (Phan, 30 Dec 2026). Since 2026-12-25 the counter blow, and the skill cast by Phản Kích Pháp Thuật (which also answers area skills), can chain by the chain chance of the one who strikes back: the plain counter up to 11 blows for characters and pets, each at 100% (Phan, 30 Dec 2026) (`turn_counter.go`), Sáng Thế Chi Phá up to 11 blows. Source: Phan remembers it from the published game; the client says nothing.

**Counter rate and the blows of a counter** (approved by Phan, 30 Dec 2026): when a character strikes back, its chain chance is multiplied by 80% + 20% x counter rate (at most 100%). 50 chain gives 44% at counter 40 and 47% at counter 70. For a pet it is 80% + 70% x counter rate (with Phản Kích Pháp Thuật the chance of the skill counts too), so a full rate raises the chain by half, held at 75% (3.8 blows on average) unless the pet's own chain is higher. Peak pets: Hắc Nhân Mã 3.8 blows a counter, Lôi Lân Ảnh 2.3, Thỏ Baby 2.2. Own attacks, Hồng Liên, the damage of a blow and monsters stay as they were. The numbers are Phan's choice, no source of the original has them. They are the table `rate_counter_chain` (`counter_rates.go`) on the page "Tỉ lệ" of the admin page: a change counts from the next fight, a running fight keeps its numbers.

**Where the counter of a character comes from** (data, 30 Dec 2026): medal Ấn Chương Kinh Nhận level 10 (+19.57), Canh Ngũ Đậu +15 or Canh Đậu +15, Canh Cải Xanh Đậu Hũ +10, monster hearts up to 17.57 (they take the place of the 16.36 chain), stone seals with one agility and one stamina gem in a hole (0.1005 a hole at level 5, about 1 an item, in place of 0.67 chain); for Bàn Địa Tộc also hammers (+6 at level 150 and 160) and Hộ Vệ (+10 to +50). Titles, engravings, sub weapon refining, Hắc Diệu, Huy Chương Mạo Hiểm and gems in gear give none; the counter lines of `data_tbl_equipt_suit` belong to pet gear.

**Counter of Hắc Nhân Mã** (30 Dec 2026): a pet with Phản Kích Pháp Thuật answers with Sáng Thế Chi Phá instead of the plain counter, near and far blows and area skills alike. Chance = chance of the skill + own counter; the official page (mc.lezi.com/info.php?id=1746&tid=249) says both count, the sum is a choice. Its gem form 60746 (65%) was unknown to `pet_passives.go`, so a pet with that gem never struck back with the skill; fixed.

**Counted in the fight logs of 29 and 30 Dec 2026** (`player.battle_logs`): after single blows the counters fit the stat (PeakChienBinh 8 of 47 at 21%, Lôi Lân Ảnh 13 of 29 at 53%), the chains too. No area blow (142 of them) was ever answered by a plain counter; since that day the focus of the skill answers.

**Where 60% and 50% come from**: `ComboDamageMulti` and `CounterDamageMulti` stand in the first commit of this server (`8c516bdf8`, 3 Oct 2026) without a source; only monsters use them now. The same commit holds a second calculation, switched off (`resolve.go`, `COMBAT_PERMILLE_V2`), where a plain attack has up to 11 blows at full strength; its counter is 50% as well.

Participant struct carries 10 additional combat stats from equipment: Counter, Combo, PraDef, PraMagDef, ReduceHurt1, ReduceHurt2, ResiCritical, ResiDefy, EnhPhyHurt, EnhMagicHurt.

## Skill effects from the texts (2026-12-25)

The data keeps the numbers of a skill only in its description and in its buff row, so both are read once into rules (cached per template) and used by characters, pets and monsters alike.

- `application/combat/skill_text.go`: text to `SkillRule` (percent of the attack, flat damage, percent of HP or MP, heal, life steal, kill chance, self stun, revive, cleanse).
- `application/combat/buff_text.go`, `buff_rounds.go`: buff row and text to `BuffRule` (stat changes, control states, poison and bleeding, shields, reflect, recovery each round).
- `domain/combat/skill_effect.go`, `skill_support.go`, `timed_buff.go`: carry them out. A buff lasts for N turns of its holder. Icons: `buffAdd {id}`, removed with the list `buffColDel` (`buffDel` holds a single number). Sleep ends with a hit. `reborn` carries the HP after a refused death (Miễn Tử, once per battle); revive uses behaviour 12000.
- `application/combat/battle_resist.go`: resistance and boost of one kind of state change the chance of that state.
- The pet that enters a battle is worked out anew (`pet.Service.ReadyForBattle`), so skills, gear and features always count.
- Target 11 is one chosen fighter of either side plus the area, not everybody. Pet target 2 is the pet itself unless the text says "chủ nhân".

Assumptions where the texts are silent: a text without a number hits with 100% of the attack and heals 100% of the healing power; HP percent damage on a boss is capped by the caster's own HP; "giảm hiệu quả với boss" halves the effect.

Check of every pet skill: `MCGAME_SKILL_DUMP=<folder with skill.json and buff.json> go test ./internal/application/combat` writes `matrix.txt` there. 1,484 active skills ran: 906 strike, and only 4 differ from the first percent of the text (all four speak of more than one share).

Tried in the game on 2026-12-25 (commit 20776b2, five palace fights of admin2 with Loni, Y Tá MM and Kim Hổ): the strikes of 100%, 155% and 250%, the flat 180 of Cửu Thiên Huyền Lôi, sleep and stun, poison (1.5 times the magic attack, three turns), the 30% of Thanh Phong Phục Sinh, and Miễn Tử once per battle all matched the texts. Not tried: Ái Tâm shield against magic, and the healing of Tự Nhiên Thuẫn, which has no number in the original and does nothing yet.

`SkillRule.NeedsGap`: Phá Toái (1098 to 1715, 10201 to 10210) and Vô Song Chiến Quỷ miss unless the target defends, cannot act, or holds a bad state. Open: "vô hiệu với BOSS" of Khóa Linh Hồn and Xích Thú is not read yet.

## Limits seen with peak characters (2026-12-25)

`bin/peakchar -fight` plays Mehdi, Rada and corridor floor 11 with the three peak characters. The defence is weighed against the attack of the attacker, never less than `300 + 5 × level` (`defenseReduction`), in fights with monsters since 25 December and between players and pets since 31 December 2026: a self-made formula approved by the owner, not the original's. `-duel` fights the characters against each other. Results and open questions (30 round limit, bosses without skills): `docs/plans/2026-12-24_01_POWER_SYSTEM_PROGRESS.md`.

## Combat Encounter Balance

`basicBattleRate` interpretation: Client stores values like `50` for normal field maps. Server treats whole-number map rates as per-thousand values, so `50` becomes `5%` (previously treated as 50%). Standard `50` rate maps tuned to approximately 6%.

Level of the monsters: those that live on a map always have the level of `data_tbl_map_creature`, whoever meets them (`MapMonster`, `map_monster.go`; asked by Phan, 30 December 2026). Experience and silver follow that level. In the other fights a monster without boss flag is still weakened to the level of the leader plus five (`NormalizeEncounterTemplateForPlayer`, from the old source, not the original). Creature combat stats use template `att*` fields instead of pet-quality `apt*` values. Large raw `life` values normalized before mapping to battle HP.

## Revive System

Implemented all revive handlers: `ReliveUseItem`, `FreeRelive`, `BBGoldRelive`, `BBNormalRelive`. All restore HP/MP, save to DB, send `onUPP`. HP restoration also added in `ToSafe` (scene_handler.go) for cancel-on-revive-dialog.

## Battle System: Solo vs Pet Mechanics

Full client-side research from decompiled ActionScript: `docs/research/2026-04-11_00_BATTLE_SOLO_VS_PET_RESEARCH.md`.

**Battle grid**: 4x5 grid with 20 positions (0-19). Enemy slots are `0..9`, player slots are `10..19`. On the player side, `10..14` is the back row and `15..19` is the front row. The `setBp(bool)` RPC controls which participant gets the front row for the current connection: `bP=true` puts the player character in front (`15..19`) and the pet behind (`10..14`); `bP=false` does the reverse.

**Solo vs Pet**: Solo sends 1 command per round (immediately). With pet sends 2 commands (batched after both select actions). If player dies with pet alive, player auto-defends and pet continues.

**Battle start protocol**: Server sends `onBattleStart` RTMP client callback (not RPC response). Triggers: `hitNpc` (proximity), `clickBoss` (boss click), `clickNpc` (NPC click), or server-initiated random encounter on `CheckBattleOnMove`.

**`onBattleStart` data**: Top-level fields: `battleFieldId`, `cList`, `guest`, `sneakFlag`, `bossFlag`, `airBattle`. `cList` is keyed by raw battle slot. Participant `type` values follow the Flash constants: `2=character`, `12=creature`, `39=pet`. With `bP=true`, reference pet battles place the pet at battle slot `10` and the player character at battle slot `15`; with `bP=false`, those two player-side rows swap. Participant DTO fields are type-specific: creatures include `bossFlag` and `withCloud`; pets include `cid` and optional `c`; players include `sp`, `spMax`, `star`, `ee`, `ef`, `en`, and optional `wp`.

**Battle-start callback contract**: Match the original Flash flow before `onBattleStart`. Send `onUpdatePet(petId, "currentHp", value)` for the active player pet, then `onSetCharState {cid, state: 5}`, then `onBattleStart`. Do not mutate the pet `id` at battle start. The client uses `onSetCharState` to move the player object into `ST_BATTLE`, and missing that callback can push the client onto the empty/no-arg `battleUpdateCmd` path.

**Grouped PVE start/playback**: For grouped PVE, `onBattleStart` is sent to every player-character participant individually, then `onBattlePlayList` is fanned out through battle watchers so all grouped members and spectators receive the same playback stream.

**Grouped round readiness**: Shared PVE rounds wait for live player-character commands only. Pet actions may still arrive from the client, but the turn processor can auto-generate pet behavior, so pets no longer block grouped round execution.

**Grouped timeout and cleanup**: Timeout resolution now merges already-submitted commands and fills timeout commands for every still-missing player character in the battle once per expired battle. If no live player characters are missing, timeout processing must use the already-submitted commands as-is instead of inventing a fallback timeout command. Ended battles are cached briefly so each participant can still complete `battlePlayEnd` after the active battle is removed.

**Grouped reward split**: Shared PVE EXP and money are stored as per-survivor shares before reward application, so each surviving grouped character receives one equal split of the total character reward pool.

**Grouped disconnect handling**: When one grouped participant disconnects and other live player characters remain, keep the battle active. Persist the disconnecting character's live HP/MP/SP, queue `ClientActionEscape` for that actor in `PendingCommands` as the grouped-leave variant, remove only that participant's deadline, and let the normal shared round emit `BH_ESCAPE` (`10130`) then `BH_ESCAPED` (`10170`) so the remaining clients see the member leave in turn order instead of through an out-of-band callback.

**Fleeing** (`internal/domain/combat/flee.go`, 29 Dec 2026): always succeeds, by order of Phan. Who flees acts before everybody else in the round, and no state (sleep, dizziness, poison) holds them back. Playback is 10130 (steps away) and then 10170 (`fadeOut` of the original, 1 s, sent with a delay of 1000 ms so that the battle closes after it). The Flash client forbids fleeing in no kind of fight; only a pet has no flee button while its master stands. In a group only the one who flees leaves (BH_CHECKESC in `BattleCreatureView.as` acts for the own figure only), with the pet, and the others fight on: `depart` takes them out of the battle, `CloseForDeparted` ends a battle of their own as lost, and `SendDepartedHome` sends the rounds up to their fading plus the end with result 2. The client then leaves the group (`groupLeave`), as the original does. Fights whose `OnEnded` counts players (duels, events) work on the roster they were started with. A disconnect (`QueuedLeave`) still leaves a fallen figure in the battle.

**Battle watcher cleanup**: Grouped battle playback fans out through `battle.Watchers`. Disconnecting members must be removed from that watcher list before later `onBattlePlayList` broadcasts or the server will keep trying to write callbacks to dead RTMP connections and spam timeout errors in Docker logs.

**Action playback**: Server sends `startSequence(actionGroups)` — array of action groups executed sequentially, actions within each group run simultaneously. Each action: `{sid, tid, bid, sSObj, tSObj, delay, end, result}`. The Flash client advances to the next group after the final action's `delay`, so end-of-turn pacing belongs on the terminal action in that group chain (for the current server flow, `BH_TURNBACK` is the safe place to add inter-actor delay). Behavior IDs: 0=idle, 1=run, 3=attack, 7=magic, 10080=return, 10100=turnback, 12000=revive, 14000=swap, 16000=summon.

**Auto-battle**: Separate priority chains for player (`battleAuto`) and pet (`battlePetAuto`): HP threshold → MP threshold → team heal → pet heal → auto-defence → main attack skill → fallback normal attack.

**Existing server implementation**: `internal/presentation/rtmp/handlers/combat/battle.go` (HitNpc), `encounters.go` (CheckBattleOnMove), `internal/domain/combat/battle.go` (ToDTO with cList).

## Battle System: Client Protocol Alignment (2026-04-11)

Fixed 11 gaps between server implementation and Flash client expectations based on decompiled ActionScript research.

**ParticipantType constants**: Research doc incorrectly listed 1/2/3. Actual Flash client GamePredef.as values: TBL_CHARACTOR=2, TBL_CREATURE=12, TBL_PET=39. Server values were already correct — do NOT change them.

**DTO field types**: Flash client reads resCode, bossFlag, withCloud, iconCode, colorCode as Numbers. Server was sending formatted strings. Now sends int values directly. bossFlag is always present (not conditional). Pet DTOs include cid (owner character ID).

**Behavior IDs**: Keep existing defend/defended mappings for client compatibility: defend stays 0 and defended stays 6. Added TurnTo (BH_TURNTO) = 10110 for melee sequencing without changing the older defend animation behavior.

**Melee vs Magic movement**: Melee attacks (ActionTypeAttack) follow: TurnTo -> MoveToTarget -> Hit -> Hurt -> Back -> TurnBack. Stationary magic/heal skill casts do not return to idle on the client by themselves, so they must end with `TurnBack` after the cast resolves. Counter attacks also include TurnTo before movement.

**Skill name display**: sSObj.skill field set on ActionTypeSkill actions so client can flash skill name on screen.

**CheckVictory with pets**: Battle continues as long as ANY participant on a side is alive. If player character dies but pet lives, battle continues (pet fights, dead player auto-defends). Battle ends only when all participants on one side are dead.

**Battle end result semantics**: result: 1 = Win (show battle report), result: 0 = Lose, result: 2 = Fled. Server previously sent result=1 for all non-flee endings.

**Battle trigger RPCs**: `hitNpc` and `clickBoss` route through the combat handler. `clickNpc` is owned by the NPC handler; normal NPCs open interaction UI there, while quest-battle NPCs such as type `20` bridge back into combat by starting a standard PVE battle from the active quest kill target.

Files changed: internal/domain/combat/battle.go, turn_builder.go, turn_executor.go, internal/presentation/rtmp/handlers/combat/handler.go, commands.go.

## What the client may not decide (2026-12-23)

- Skill level comes from the learned skill, never from the command. Pets can only use skills they have learned.
- `battlePlayEnd` works only for a participant, pays and counts quest kills once per player, and cannot end a running battle that other players are in.
- Each battle has a turn lock (`Battle.LockTurn`): commands, timeouts and disconnects are handled one after the other. `Battle.ClaimEnd` makes sure rewards are settled once.
- Since 30 Dec 2026 (owner's order) a character or pet without an order after 25 seconds (TIMEOUT -40) strikes a random foe within reach plainly, in every kind of fight; before, it stood on guard.
- After a turn timeout the battle is settled if it is over; otherwise a new deadline starts. Before, a second absence stopped the battle for up to 10 minutes.
- `useBloodBag` is the free healing outside a battle since 29 December 2026, see [auto-play.md](auto-play.md).
- `mazeRecover`, `freeRelive`, `bbNormalRelive` and `bbGoldRelive` are refused: they healed for free and the client does not offer them. `reliveUseItem` uses one item 721, only when the character is dead. Buying one for 18 gold in the same dialog is not built.

## Three repairs of 31 Dec 2026

- Getting up: in a fight between players only the attacker settled the end (`cacheEndedBattle` took `SidePlayer` alone), so the attacked one was told 0 HP while the server kept more. OK, Về and the countdown then answered "success" without the HP and the death window came back. Now every character of the fight settles its own end, and `reliveUseItem` and `toSafe` always send `onUPP`. Who already stands pays nothing.
- Tấn Tiệp Thủ Hộ (3426, 3434, 3435) works only on the own fighting pet (Phan; `own_pet_skills.go`, read by `client-web/tools/pack/ownPet.ts`). The table gives levels 2 and 3 to 8 and 10 members. Effects are as in the table. Áo Nghĩa - Tấn Tiệp Thủ Hộ of the boss (3409) stays.
- Not tried in a real fight yet.

## Fights read a copy of the character (25 Dec 2026)

`buildPlayerParticipant` adds gear and feature bonuses to a copy. Before, it added them to the character in the cache, so they grew with every fight and the attributes were saved too large. Spoiled characters: [handoff/equipment.md](handoff/equipment.md).

## Rules taken from the reference folder of Phan (approved 2026-12-29)

- Suy Yếu Linh Hồn (4019, 4029, 4030): both cuts of the target fall by 2.5 / 4.5 / 7.5 × quality factor². Duy Trì Tốc Độ (4020, 4031, 4032): dodge rises by the same sizes. Three rounds each, in `application/combat/sourced_skills.go`.
- Tự Hồi Phục (3817 to 3819), `domain/combat/self_recover.go`: each round the lower of HP and MP (by share, both when equal) gets 25 to 30% of what is left, at least 4 / 7 / 10% of the maximum, × 1.5 when critical. The critical rate of the pet is used, which the folder does not say. The "Đổi" form (4059) has no number and does nothing.
- Khóa Hồn (buffs 2150 and 80042): `BuffRule.Lasting` (no cleansing, stays through death until its rounds end), `NoRising` (no raising by skill or item), never on bosses. It covers every skill that lays these buffs, also SKILL546801.
- Piercing (`damage.go`): passes the defence and the plain cut (ReduceHurt), not the final cut (PraDef, PraMagDef). The immune states (70019, 70040, 70041) take the whole blow since 30 December 2026, piercing or not; see below.
- Resistance of gems (`domain/character/gem_stats.go`): worked out for each state by itself, 40 in full, 60 → 44, 90 → 47, 135 → 50, 300 → 56, straight lines between. Stone seals and all other sources count in full.
- Họa Địa Vi Lao: see the next part. The official Chinese site (mc.lezi.com, info 2821) and a 2011 guide (lequ.com, 11169) say that the bound target takes no damage.

## Healing, kinds, the lock and immunity (30 Dec 2026)

Points 1, 2, 4, 14 and 17 of the comparison with the reference folder, the bomb and the immune states, all approved by Phan.

- Cost in health (`skill_effect.go`, `skill_support.go`): a share of the HP the payer has NOW, for every skill of players, pets and monsters (word of Phan, 30 Dec 2026; the text of 6225 says so too). "Thuốc Kích Thích" is included by name although its text says "giới hạn HP". The HP needed to cast stays a share of the maximum. Cost in MP is unchanged.
- Healing (`healing.go`): base = MP limit / 5 + stamina of the target x 4 + energy x 13 + magic attack x (level - 50) / 300, times the percent of the skill. Critical x 1.5 + extra critical damage, no resistance. Awakened skills ("mất HP càng nhiều"): x 1.2, up to 1.5 on a badly wounded target. No more random spread. Not changed: skills that give a share of the target's HP, the plain Cường Dũ (buffs 67 to 76, a share of the HP limit each round), and healing done by monsters.
- Kinds (`kind_advantage.go`): `class_id` of the creature row; +-30, +-15, boss kind +-20 against the other six, on damage and on debuff accuracy (same number for debuffs: our reading). Characters have no kind.
- Họa Địa Vi Lao (`bound_state.go`, `StatusBound`): rules and own readings stand in the head of the file. On bosses half the chance.
- Da Kháng Tính (`cleanse_skin.go`): damage each round first, then control, never stats. SKILL542501, 542701 and 543001 have the same text and still take any state.
- Immune states are `EffectImmunePhysical` / `EffectImmuneMagic`. Damage each round (poison, bleeding) still passes them.
- Healing each round of the awakened Quang Minh Hộ Thân (buffs 30201 to 30210): same base, wounds of the round, no critical.
- Level difference: Drive (Shit_Fact 1, point 5) names a final cut by level difference, without a number; nothing is built, Phan was asked. Today only the level of the attacker counts, +2% each.
- Bomb: skills 3916 and 3625 cost the monster 30% of its HP limit, never the last point, and the blow is that much before the target's defence (`LifeBlow`). A cost in HP is now told to the client (`uHp`).

## Random targets, percents and critical extra (30 Dec 2026)

Approved by Phan as S1 to S4 of `docs/research/2026-12-29_07_NGAU_NHIEN_VA_CHI_SO_RESEARCH.md`, after the reference folder.

- Random targets (`random_rank.go`, client `areaOf`): monsters by row as before; a team with characters column by column from the middle, the starting place of the character before that of its pet. The rank stays with the place after a swap. It counts for skills on friends too. A client that joins again after a swap may light another order; the server decides. A side of pets only keeps the old order.
- Skills with a shape (`target_resolver.go`, `target_nearest.go`, client `areaOf`), rule of Phan of 30 Dec 2026, on purpose not as the original: a place that is empty or whose fighter is dead uses up no target. A row (area 2) goes on to the next one in the same row and ends with it; a column (1) takes nobody else; a cross (3) fills its free places with whoever stands nearest to the chosen one, on that side of the field, diagonally before two places away, the left one of two equally near. The original counted a dead fighter as one of the targets of a row. It holds for characters, pets, monsters and bosses.
- Extra critical damage is added to the critical blow: 2 + extra.
- Percents (`stat_factor.go`): attack, magic attack, both defences and speed are root x (1 + outside + rounds + states). A plain number of a state is added to the root. Lowering states, broken defence and "attack by lost HP" follow the same rule. `OutsidePercent` is filled by `outside_percents.go`. The HP limit is left as it was.
