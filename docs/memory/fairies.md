# Fairies (Tiểu tiên)

- State `fairy` in `character_stat_features`; service `application/fairy`, handlers `handlers/fairy`. Only one fairy guards; its look goes to login, the scene and `onFairyOn` / `onFairyOff`.
- Prices as the client shows: 100000 silver or 39 gold. All changes hold one mutex.
- Stats: `statfeature/fairy_bonus.go`. The guard gives its five attributes by growth color (20 to 40 percent, less under 75 satiety) and its passive skills (type 11). Active skills become `RoundBuff`s, applied at round start in `domain/combat/turn_processor.go`: list place 1 in rounds 1, 6, 11, place 2 in rounds 2, 7, 12.
- Guesses: growth crit 5% ×10 and 1% a full level, base growth 1/20 of the step, 20 growth and 10 fruit feeds a day, satiety never falls. Bought fairies cost 550 gold. The item for looks 15 and 16 is unknown.
- Active skills without stat numbers take them from the buff descriptions (`statfeature/fairy_effects.go`): heal from attack, debuff resist and accuracy, defence break, poison, mana burn, attack for lost HP, reflect, damage cut, silence, life steal. `domain/combat/round_effect.go` plays them. Procs roll once per attack on one enemy that was hit.
- Round buffs change the plain `Attack`, `Defense`, `Speed` fields as well as `EffStats`, because the battle path in use reads the plain fields.
- Mana burn: the skill text says 5/8/13 percent and the status text 10/15/20; the server uses the skill text, of the current MP.
- Boxes (`item/effect_fairy_boxes.go`): 4010 Casper, 4030 Death (level 80), 3990 a random card, 7247 three fruits 20/30/50, 3639 a choice of two books. Not open: 6070 and 6669 (paid, contents unknown) and trading in the four cards 4011 to 4014 (the text does not say which fairy).
