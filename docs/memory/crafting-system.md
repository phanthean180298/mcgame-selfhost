# Crafting System

## getMakeColor (Preview)

Read-only preview returning crafting success percentages for 4 quality tiers before player confirms via `newMake`.

Request: `getMakeColor(materials, recipeID)`. Materials object: `{1: {tempBagFlag, idx}, 2: {...}, 3: {...}}`. When `tempBagFlag=true`, `idx` is temp bag slot; when false, `idx` is database ID.

Response: `{canMake: true, colorPerList: {makePer1: 85, makePer2: 60, makePer3: 30, makePer4: 5}, flag: 0}`.

Preview bucket mapping: `makePer1`=green (color code 2), `makePer2`=blue (3), `makePer3`=purple (4), `makePer4`=orange (5).

## Quality Tier Determination

The tier comes from the level of the chosen materials (next section). `TBL_RECIPE_PLAN` is not used for equipment: its ids are fashion recipe ids (`TBL_RECIPE`), and 86 of them equal equipment ids only by accident.

## Custom Material Level Craft Rates

Equipment crafting supports custom probability model based on material levels (2-6):

| Material Level | Craft Rates |
| --- | --- |
| 2 | makePer1=100 (100% green) |
| 3 | makePer2=100 (100% blue) |
| 4 | makePer3=100 (100% purple) |
| 5 | makePer3=95, makePer4=5 (95% purple, 5% orange) |
| 6 | makePer4=100 (100% orange) |

Mixed-level selections use lowest supported material level as cap profile. Level 6 materials are only accepted for equipment of level 61 and up (client text). These odds, the result of level 1 materials and the prefix rules below are our own: no original source. Material levels resolved from item-template `level`/`itemLevel`; when `0`, derives from color band (colorCode 1..5 => levels 2..6).

Craft Result Quality Ranges: makePer1=green q1..5, makePer2=blue q6..10, makePer3=purple q11..15, makePer4=orange q16..20 (until 25 December 2026 each was one colour too high, so purple had the stats of orange).

## Crafting Prefix Rules

Single 100% bucket: randomizes `preNameType` from 1..5.

Multiple buckets with nonzero rates: lower bucket locks to `preNameType=5` ("Trac Viet"), highest bucket randomizes `preNameType` from 1..5.

Examples: `makePer1=100` -> green with random prefix. `makePer1=95, makePer2=5` -> 95% green "Trac Viet" + 5% blue random prefix. `makePer3=95, makePer4=5` -> 95% purple "Trac Viet" + 5% orange random prefix.

## Equipment Maker Signature

`changeName` RPC lets players sign their name onto equipment. Validates: owned equipment, bound, purple-or-higher quality. Requires material from template field `requireItem3`. Charges 10,000 silver, consumes one material. Persists `maker` so tooltip renders `maker + " che tao"`.

During `newMake`, crafter's character name is automatically persisted into the `maker` field.

## Equipment Random Elements

All equipment that comes with a quality (crafted, quests, shops, gift bags, treasures) gets a random element from quality 5 on. See "Quality of equipment" in `equipment-tooltip.md`.

## Change Prefix Handler

`changePrefix` (preview) and `sureChangePrefix` (confirm) for re-rolling equipment prefixes.

Eligibility: Purple-or-higher quality equipment. Three template-specific material slots. All materials must resolve to same level.

Material Level Restrictions: Purple equipment accepts levels 4, 5, 6. Orange equipment accepts levels 5, 6.

Silver Cost: `reqLevel * reqLevel * 10`.

Result by Material Level:

- Level 4: Rerolls into purple band, reduces star level by 1.
- Level 5: Keeps orange at current quality; non-orange becomes "Trac Viet tim" (purple Trac Viet).
- Level 6: Keeps "Trac Viet cam" (orange Trac Viet) unchanged; otherwise rerolls inside orange band.
- Both preview and confirm reroll element. Sockets unchanged.

Pending preview stored per character between `changePrefix` and `sureChangePrefix`.

## Orange Equipment System Notice

Broadcasts `onSystemSay` when crafting (`newMake`) or change-prefix (`sureChangePrefix`) produces orange-quality equipment. `changePrefix` preview DTO forced to `binded = "1"`. `sureChangePrefix` persists `IsBound = true`.

## Exchange rule (all making)

`ExchangeForCraft` (`internal/application/item/craft_exchange.go`) checks owner, bag, counts and free room, then spends and grants together. A refusal costs nothing. Used by `newMake`, material mixing, gem composing, cooking and medicine. Only equipment marked `makable` with listed materials can be made; bank and worn items cannot be spent.

Mixing takes only kind 6 materials and item 2039; orange materials cannot be mixed further. VIP right 8 adds its bonus for purple materials.

## Recipe and life skill books

- Books teach the recipe of the same name; six renamed ones are mapped by id in `internal/application/skill/recipe_books.go` (2716 to 5305 is by elimination).
- 2400 teaches fishing, 2408 herb gathering. 2412 (Ám Khí) is refused and kept, as that skill has no recipes.
- Level upgrades cost the `Price` of the skill row, bound silver first.

## Fashion recipes and furnace

- Only whole sets (`TBL_RECIPE` type 1) can be bought with points or traded three for one. Pieces (type 2, price -1) are joined ten for one with `makeAllChips`.
- The furnace checks every balance before it takes the first one.

## Not in the original data

- Level 8 recipes 5214-5219 and 5226-5228 have no ingredients; skill 6968 has no book; skills 19 and 20 have no recipes.
- Guessed numbers: mastery +20 per dish, Mật Bảo star odds 70/25/5.
- `newWingAdvanced` (Linh Phiến and Linh Vũ growth) and `changeWingRes` are not built: no cost table.

## Owner decisions (25 December 2026)

- All level 5 materials: 95% purple, always "Trác Việt", and 5% orange with a random prefix.
- Mật Bảo: 60 crafts a day, and every recipe of levels 1 to 6 is open without scroll or skill level (`mysterytreasure/skill.go`). Scrolls are refused and kept.
- Cooking and medicine level 1 are learned without a book.
