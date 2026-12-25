# Skill costs and couple skills

- `use_mp` and `use_hp` of `data_tbl_skill`: from 1 up a number of points, below 1 a share of the caster's maximum. The client reads both so (`logic/Battle.as:227`, `system/Core.as:1140`). Until 2026-12-25 the server cut the shares to 0 and 88 skill rows lost a cost.
- `internal/application/combat/skill_cost.go` turns the share into `SkillRule.ShareMP` and `ShareHP`. Where the skill text already names the cost, only the text counts, so nothing is paid twice.
- **Held back until the effect exists:** a support skill that leaves no state and has no other effect costs no share, because the original gives no size for its effect and the cast would do nothing. Today: Duy Trì Tín Ngưỡng ∮ (5113-5115), ㄨ (5116-5118) and Bảo Thạch (60740-60742), 55 to 80% of HP and MP, and Thánh Linh Duy Trì (5508-5510), 40% of HP. The cost comes back by itself once the skill gets an effect.
- `NeedHP`: like the client, a player or pet needs the whole share of `use_hp` to cast, also where the text names the cost (Duy Trì Tín Ngưỡng, Thuốc Kích Thích). Before, 2 HP were enough.
- Players and pets pay. A skill that cannot be paid becomes a normal attack.
- **Creatures do not pay these shares** (choice of this project): at 5 to 90 percent a cast they would run out after a few casts, and the bosses were matched to filmed fights. Costs in points or in the text stay as before for them.
- `use_hp` in points (1 row) is still not taken.
- Couple skills `SKILL463101` and `SKILL487901` work on the married partner only (`partner_target.go`, `partner.go`), like `BattleCreatureView.as:718`. On anybody else, or without a marriage, the cast becomes a normal attack and costs nothing. The first needs the partner alive, the second needs them fallen.
- Not written: the bonus by closeness, whose numbers are in neither the data nor the client.
