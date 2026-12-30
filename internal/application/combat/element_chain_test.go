// Which skills take part in the element chain, what the Marksman has more in critical blows, and how long the record is kept.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata/models"
)

func TestOnlyMarksmanSkillsChain(t *testing.T) {
	if got := chainKindOf(&models.SkillTemplate{Name: "Băng Trùy!", ReqClass: "|4@|"}); got != skill.ChainSmallGroup {
		t.Errorf("kind %v", got)
	}
	if got := chainKindOf(&models.SkillTemplate{Name: "Phi Vũ", ReqClass: "|100|"}); got != skill.ChainNone {
		t.Errorf("a monster skill chains: %v", got)
	}
}

func TestOnlyTheMarksmanHasTheLargerCriticalBlow(t *testing.T) {
	for class := 1; class <= 6; class++ {
		fighter := combat.NewParticipant("7", "hero", combat.SidePlayer, false)
		copyCharStatsToParticipant(fighter, &character.Character{ClassID: class})
		want := 0.0
		if class == 4 {
			want = 0.5
		}
		if fighter.CriticalMore != want {
			t.Errorf("class %d has %v more, want %v", class, fighter.CriticalMore, want)
		}
	}
}

func TestTheChainRecordGoesIntoTheNextBattleUntilForgotten(t *testing.T) {
	service := &Service{}
	record := combat.ChainRecord{HP: 1003, Kind: skill.ChainSingle}
	fighter := combat.NewParticipant("7", "hero", combat.SidePlayer, false)
	fighter.EntityType, fighter.EntityID, fighter.Chain = combat.ParticipantTypeCharacter, 7, record
	battle := combat.NewBattle(combat.BattleTypePVE, 20)
	battle.AddParticipant(fighter)
	service.keepChains(battle)
	if got := service.chainRecord(7); got != record {
		t.Errorf("record %v, want %v", got, record)
	}
	service.ForgetChain(7)
	if got := service.chainRecord(7); got != (combat.ChainRecord{}) {
		t.Errorf("record %v after leaving, want none", got)
	}
}
