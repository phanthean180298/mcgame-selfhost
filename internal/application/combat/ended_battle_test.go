// Both players of a fight between players settle their own end of it, whichever side they stood on.
package combat

import (
	"testing"

	"go.uber.org/zap/zaptest"

	domaincombat "mcgame-server/internal/domain/combat"
)

func TestBothPlayersOfAFightSettleItsEnd(t *testing.T) {
	service := NewService(newTestBattleRepo(), &testBattleLogRepo{}, nil, &testCharacterRepo{}, nil, nil, zaptest.NewLogger(t))
	battle := domaincombat.NewBattle(domaincombat.BattleTypePVP, 20)
	for id, side := range map[string]domaincombat.Side{"1": domaincombat.SidePlayer, "2": domaincombat.SideEnemy} {
		player := domaincombat.NewParticipant(id, "player", side, false)
		player.EntityType = domaincombat.ParticipantTypeCharacter
		battle.AddParticipant(player)
	}
	service.cacheEndedBattle(battle)

	if !service.AckBattleCleanup(battle.ID, 1) || !service.AckBattleCleanup(battle.ID, 2) {
		t.Fatal("each of the two must be told once that the end is theirs to settle")
	}
	if service.AckBattleCleanup(battle.ID, 2) {
		t.Fatal("the end is settled only once")
	}
}
