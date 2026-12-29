// The text of buff 838 and the skills that take part in the element chain.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata/models"
)

func TestChainPassiveIsReadFromItsText(t *testing.T) {
	text := "Điểm HP giảm 10%, tấn công pháp thuật \ntăng 10%, sát thương do bạo kích \ntăng từ 1 lần đến 1,5 lần, \nsát thương do chuỗi nguyên tố tăng \ntừ 0,8 đến 1,2 lần."
	chain, critical := readChainPassive(tidyText(text))
	if int(chain+0.5) != 40 || int(critical+0.5) != 25 {
		t.Errorf("chain %v, critical %v, want 40 and 25", chain, critical)
	}
}

func TestOnlyMarksmanSkillsChain(t *testing.T) {
	if got := chainKindOf(&models.SkillTemplate{Name: "Băng Trùy!", ReqClass: "|4@|"}); got != skill.ChainSmallGroup {
		t.Errorf("kind %v", got)
	}
	if got := chainKindOf(&models.SkillTemplate{Name: "Phi Vũ", ReqClass: "|100|"}); got != skill.ChainNone {
		t.Errorf("a monster skill chains: %v", got)
	}
}

func TestAwaitedElementGoesIntoTheNextBattle(t *testing.T) {
	service := &Service{}
	fighter := combat.NewParticipant("7", "hero", combat.SidePlayer, false)
	fighter.EntityType, fighter.EntityID, fighter.AwaitedElement = combat.ParticipantTypeCharacter, 7, 6
	battle := combat.NewBattle(combat.BattleTypePVE, 20)
	battle.AddParticipant(fighter)
	service.keepElements(battle)
	if got := service.awaitedElement(7); got != 6 {
		t.Errorf("awaits %d, want 6", got)
	}
	fighter.AwaitedElement = 0
	service.keepElements(battle)
	if got := service.awaitedElement(7); got != 0 {
		t.Errorf("awaits %d after the chain broke, want 0", got)
	}
}
