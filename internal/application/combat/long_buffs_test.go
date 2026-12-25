// Long buffs in battle: the experience of a won battle is multiplied, and every fighter's battle buffs
// are counted once.
package combat

import (
	"context"
	"testing"

	domainbuff "mcgame-server/internal/domain/buff"
	domaincombat "mcgame-server/internal/domain/combat"

	"go.uber.org/zap"
)

type fixedLongBuffs struct{ spent map[int64]int }

func (f *fixedLongBuffs) ExpRates(context.Context, int64) (float64, float64) { return 1.5, 3 }

func (f *fixedLongBuffs) SpendBattle(_ context.Context, id int64) []*domainbuff.Buff {
	f.spent[id]++
	return []*domainbuff.Buff{{ID: id}}
}

func TestLongBuffsRaiseExperienceAndCountTheBattle(t *testing.T) {
	service := NewService(newTestBattleRepo(), &testBattleLogRepo{}, nil, &testCharacterRepo{}, nil, nil, zap.NewNop())
	if got := service.buffedCharacterExp(context.Background(), 1, 101); got != 101 {
		t.Fatalf("exp without buffs = %d", got)
	}
	buffs := &fixedLongBuffs{spent: map[int64]int{}}
	service.SetLongBuffs(buffs)
	if got := service.buffedCharacterExp(context.Background(), 1, 101); got != 152 {
		t.Fatalf("character exp = %d, want 152", got)
	}
	if got := service.buffedPetExp(context.Background(), 1, 50); got != 150 {
		t.Fatalf("pet exp = %d, want 150", got)
	}

	battle := domaincombat.NewBattle(domaincombat.BattleTypePVE, 20)
	battle.AddParticipant(&domaincombat.Participant{ID: "1", Side: domaincombat.SidePlayer, EntityType: domaincombat.ParticipantTypeCharacter, EntityID: 1, IsAlive: true})
	battle.AddParticipant(&domaincombat.Participant{ID: "pet_5", Side: domaincombat.SidePlayer, EntityType: domaincombat.ParticipantTypePet, EntityID: 5, OwnerID: 1, IsAlive: true})
	result := &domaincombat.BattleResult{}
	service.spendBattleBuffs(context.Background(), battle, result)
	if len(buffs.spent) != 1 || buffs.spent[1] != 1 || len(result.SpentBuffs[1]) != 1 {
		t.Fatalf("spent = %v, result = %v", buffs.spent, result.SpentBuffs)
	}
}
