# Rules for made characters

Every test character made or changed by hand keeps the rules of the original, also when an account is created (Phan, 29 December 2026). `cmd/peakchar/rules.go` holds them: `peakchar` refuses to write a thing that breaks one, and `bin/peakchar -check 175,777` reads finished characters against them without writing. Run the check after every change made with a one-time tool.

| Thing | Rule | Source |
|---|---|---|
| Class skill | Character level `req_level` **and** class rank `req_c_l`. Skill level 1 needs no rank, 2 and 3 rank 1, 4 and 5 rank 2, 6 and 7 rank 3, 8 and 9 rank 4, 10 rank 5 | `data_tbl_skill`, `SkillUseSlot.as:593` |
| Class rank | Promotion quests at level 10, 40, 80, 119, 150 give rank 1 to 5. So level 50 stops at skill level 5, level 120 at 9 | `data_tbl_quest` 686 to 691, 677, 2471, 4045, 5414; guides of 4399 and funmily |
| Rebirth skills (`req_c_l` 10), mount, Ma Pháp Bí Trận | Only after a rebirth, which this server does not have | `CHARACTORPANEL_S[81]`, `MAGIC_ARRAY_PANEL_U[31]` |
| Quality, prefix, element, color lines | Only weapon, off-hand, armour, jewel, pet gear and wing, and only when the template names no color | `data_tbl_equipt_template`, `EQUIPTFUNCPANEL_S[48]` |
| Glove, tool kit, rod (kind 12) | Always white. Stars, holes and gems are allowed | client slot `EQUIP_COMMON`, `TipEquip.as:3295` |
| Gloves 1127 and 1131 | VIP players only | text of the item |
| Costume, flyer, magic weapon | No stars from the star stone, no holes | `TipEquip.as:3295` |
| Sublimation | Gear of level 50 or more, orange Trác Việt | `EQUIPTFUNCPANEL_S[161]` |
| Main magic weapon | Level 16 needs character level 100. Rank 8 (numbers above 90% of the template) needs weapon level 20. The color follows the level | `EQUIPTFUNCPANEL_S[144]`, `[180]` |
| Pet | Owner level `use_lv`, at most 5 levels above the owner. Every star adds growth (12 stars 1.56) | `AUTOEXPPANEL_S[5]`, star pills |
| Features | Seals and guards 50, natural energy 70, star palace, awakening, fairy and pet souls 80, pet evolution 120, Kỳ Linh gear 150 | panels of the client, `req_level` of the tables |
| Medal | `clevel` | `data_tbl_medal` |
| Title | Way to get it open at that level; kind 2 counts always, one per family | [title-system.md](title-system.md) |

Where neither the client, the data nor a guide names a level, write "no source" and do not count it as checked. A change that alters power in a way Phan has not asked for is listed for him, not written.

## Why the orange glove came back

`newGear` gave quality 20 to every template whatever its kind. The first repair corrected the data and left no note and no check, so the next glove made by the tool was orange again. The tool now gives quality only through `takesQuality`, and `rules_test.go` keeps it.

The audit of Hạo Thiên and the open points: [research](../research/2026-12-29_04_HAO_THIEN_CAP_50_RESEARCH.md).
