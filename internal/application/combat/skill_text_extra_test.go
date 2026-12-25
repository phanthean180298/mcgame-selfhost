// The rules that stand beside the main size of a skill text, read from the original texts.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/stats"
	"mcgame-server/internal/gamedata/models"
)

func TestTextExtras(t *testing.T) {
	cases := map[string]struct {
		kind, target int
		text         string
		want         combat.SkillRule
	}{
		"raised N times":  {gamedataTypeClose, 4, "Sát thương tăng 2.2 lần", combat.SkillRule{MinRate: 2.2, MaxRate: 2.2}},
		"deals N times":   {gamedataTypeClose, 4, "Gây ra 3  lần STVL", combat.SkillRule{MinRate: 3, MaxRate: 3}},
		"magic N times":   {gamedataTypeMagic, 4, "Tăng 4 lần sát thương ma pháp", combat.SkillRule{MinRate: 4, MaxRate: 4}},
		"heals N times":   {gamedataTypeMagicHeal, 8, "Lượng hồi phục tăng 2.5 lần", combat.SkillRule{HealPower: 250}},
		"or else 5%":      {gamedataTypeFuncHurt, 4, "Xác suất 44% làm cho mục tiêu mất \n25% HP. Nếu không chỉ mất 5% HP", combat.SkillRule{TargetMaxHP: 25, TargetMaxHPLow: 25, LifeOdds: 44, LifeElse: 5}},
		"odds and mana":   {gamedataTypeMagic, 4, "70% tạo ra 380% STMP, ngược lại sẽ hồi 50% MP cho mục tiêu", combat.SkillRule{MinRate: 3.8, MaxRate: 3.8, HitOdds: 70, MissHealMP: 50}},
		"aim and pierce":  {gamedataTypeClose, 4, "Giảm 10 điểm chính xác, tăng 5 tỉ lệ khiến đối phương bỏ qua phòng ngự, gây ra 110% sát thương vật lý đối với mục tiêu.", combat.SkillRule{MinRate: 1.1, MaxRate: 1.1, Aim: -10, Pierce: 5}},
		"taken mana":      {gamedataTypeMagic, 4, "Lấy đi điểm pháp lực của mục tiêu, lượng pháp lực mất đi trong khoảng từ 5% điểm hiện tại của mục tiêu và 3% điểm hiện tại của bản thân, tuy nhiên vẫn giữ lại cho mục tiêu ít nhất 7% năng lượng hiện tại.", combat.SkillRule{ManaNow: 5, ManaOwn: 3, ManaLeft: 7}},
		"one or two":      {gamedataTypeStateDel, 8, "Có thể giải trừ trạng thái bất lợi trên người 1 đồng đội, trong đó 40% giải trừ 1 buff, 5% giải trừ 2 buff", combat.SkillRule{Cleanse: 1, CleanseOdd: 40, CleanseTwo: 5}},
		"the pet's price": {gamedataTypeFuncHurt, ownPetTarget, "Pet hi sinh 30% sinh mệnh để gia tăng năng lực trong 3 lượt", combat.SkillRule{TargetCostHP: 30}},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			got := buildSkillRule(&models.SkillTemplate{Type: float64(c.kind), TargetType: float64(c.target), Description: c.text})
			if *got != c.want {
				t.Errorf("got  %+v\nwant %+v", *got, c.want)
			}
		})
	}
	if got := neededLife("Hi sinh bản thân (Phải có lượng HP trên 90% khi sử dụng kỹ năng này)"); got != 90 {
		t.Errorf("needs %v%%", got)
	}
}

func TestGuardText(t *testing.T) {
	skill := &models.SkillTemplate{Type: gamedataTypeDefender, Description: "sẽ giảm 40% phòng ngự vật lý, tăng 50% phản kích để đỡ đòn cho đồng đội của mình."}
	got := buildBuffRule(nil, skill)
	if got == nil || !got.Guard || len(got.Props) != 2 || got.Props[0] != (combat.BuffProp{Prop: stats.PropPhysDef, Size: -40}) || got.Props[1] != (combat.BuffProp{Prop: stats.PropCounter, Size: 50}) {
		t.Fatalf("got %+v", got)
	}
	if combatTarget(skill) != combat.TargetTeam {
		t.Error("a guard stands for an ally")
	}
}

func TestStatesNamedByWords(t *testing.T) {
	share := buildBuffRule(&models.BuffTemplate{Description: "Nếu BUFF tạo cho chủ nhân thì 75%  sát thương   sẽ chuyển cho  pet"}, &models.SkillTemplate{Type: gamedataTypeStateAdd})
	cheap := buildBuffRule(&models.BuffTemplate{Description: "Khi mục tiêu sử dụng kỹ năng thần  khí thì lượng   SP tiêu  hao giảm 85%"}, &models.SkillTemplate{Type: gamedataTypeStateAdd})
	if share == nil || share.Effects[0].Effect != combat.EffectSharePain || share.Effects[0].Percent != 75 {
		t.Errorf("shared pain %+v", share)
	}
	if cheap == nil || cheap.Effects[0].Effect != combat.EffectCheapSpirit || cheap.Effects[0].Percent != 85 {
		t.Errorf("cheap SP %+v", cheap)
	}
	locked := buildBuffRule(&models.BuffTemplate{Kind: buffSilence}, &models.SkillTemplate{Type: gamedataTypeStateAdd, Description: "rơi vào trạng thái khóa, vô hiệu với BOSS"})
	if locked == nil || !locked.NoBoss {
		t.Errorf("lock %+v", locked)
	}
}
