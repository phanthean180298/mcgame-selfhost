# Runes (Phù Văn)

- Rune places on a spirit vessel (Hồn Khí) open in pairs at vessel levels 5, 10, 15, 20, 25, 30, 40, 50 (`internal/application/dress/deco_rune_places.go`). Odd places take character runes, even places pet runes.
- The client draws a place only when `activeFlag` lists it: `{r:[1,1,0,...],s:{...}}`. The stored flag keeps `r:{}`; the list is worked out when `decoInfo` is sent.
- A place must be empty, and a vessel takes one rune per property for each side (a guess: the panel shows one value per property).
- Character runes add to the character, pet runes to the battle pet (a guess, same as talents and the handbook). Pet values: 1/4/5/6/7/11 as they are, 34/59/60/62/63 ÷100, the rest ÷10000.
- Exchanged and granted runes go to the bag of their own kind. An exchange with no room changes nothing.
- Rune bags 5132–5207 give the rune in their name, chests 5209/5210 a random purple/orange one (`effect_rune_bags.go`). Choice chests 5211–5214 are not opened yet.
- `runeExp` is pushed with `onUPP`; refusals with `onSystemMidMsgOrNote`.
- Checked on 29 Dec 2026: 19 stats, for characters and pets, each in 4 colours and 10 levels. Final damage 62/63, final cut 59/60, critical 13, its refusal 31, debuff 32, its refusal 58, dodge 9 and accuracy 8 are all there; nothing was missing. `deco_rune_list_test.go` keeps it so.
