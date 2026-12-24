# Passive skills of the character

Skills with kind 2 and type 11: class, guild (use_env 4) and magic weapon (use_env 5) skills. Until 2026-12-24 they gave nothing.

- `internal/application/skill/passive_bonus.go` adds the buff row of the highest learned level to the stats (`itemService.AddCharacterBonusProvider`).
- `passive_text.go` holds the skills whose buff row is empty; the numbers are those of the skill text.
- Target 1 is `SKILL_TARGET_TYPE_SELF` in `Battle.as`: the character and the own pet. Hunter skill Phát Hỷ Thuật helps both, Kích Trí Thuật only the pet (its text says so). Target 1 skills of the battle pet (Dụng Thuật Binh Khí, Thiên Y Vô Phùng, Phục Trang Chế Tác) help the owner too: `internal/application/pet/shared_passives.go`.
- The sheet is sent again after a skill is learned. After the battle pet changes, the sheet of the owner follows at the next refresh; a battle always reads fresh values.

No number in the original: the HP of Dịch Cân Kinh and Hữu Dưỡng Thuật from level 6, and of Kết Giới Tà Năng. No HP is given for them.
