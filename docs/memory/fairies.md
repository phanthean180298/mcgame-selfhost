# Fairies (Tiểu tiên)

- State `fairy` in `character_stat_features`; service `application/fairy`, handlers `handlers/fairy`. Only one fairy guards; its look goes to login, the scene and `onFairyOn` / `onFairyOff`.
- Prices as the client shows: 100000 silver or 39 gold. All changes hold one mutex.
- Stats: `statfeature/fairy_bonus.go`. The guard gives its five attributes by growth color (20 to 40 percent, less under 75 satiety) and its passive skills (type 11). Active skills become `RoundBuff`s, applied at round start in `domain/combat/turn_processor.go`: list place 1 in rounds 1, 6, 11, place 2 in rounds 2, 7, 12.
- Guesses: growth crit 5% ×10 and 1% a full level, base growth 1/20 of the step, 20 growth and 10 fruit feeds a day, satiety never falls. Most active skills have no amounts in the data, so only the stat ones work. The item for looks 15 and 16 is unknown.
