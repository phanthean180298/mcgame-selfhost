package combat

import (
	"context"
	"testing"

	domaincombat "mcgame-server/internal/domain/combat"
	domainpet "mcgame-server/internal/domain/pet"

	"go.uber.org/zap/zaptest"
)

func TestSettlePets(t *testing.T) {
	cases := []struct {
		name                   string
		hp, mp, wantHP, wantMP int
		life, wantLife         int
	}{
		{name: "wounds heal", hp: 40, mp: 12, wantHP: 100, wantMP: 50, life: 100, wantLife: domainpet.MaxLife},
		{name: "a fallen pet is full again", hp: 0, mp: 0, wantHP: 100, wantMP: 50, life: 5, wantLife: domainpet.MaxLife},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			repo := &testPetRepo{pets: map[int64]*domainpet.Pet{44: {ID: 44, CharacterID: 1, Life: tc.life, CurrentHP: 100, CurrentMP: 50}}}
			service := NewService(newTestBattleRepo(), nil, nil, nil, nil, repo, zaptest.NewLogger(t))
			battle := domaincombat.NewBattle(domaincombat.BattleTypePVE, 20)
			battle.AddParticipant(&domaincombat.Participant{ID: "pet_44", Side: domaincombat.SidePlayer, EntityType: domaincombat.ParticipantTypePet, EntityID: 44, OwnerID: 1, MaxHP: 100, CurrentHP: tc.hp, MaxMP: 50, CurrentMP: tc.mp})

			service.settlePets(context.Background(), battle)

			pet, err := repo.FindByID(context.Background(), 44)
			if err != nil {
				t.Fatal(err)
			}
			if pet.CurrentHP != tc.wantHP || pet.CurrentMP != tc.wantMP || pet.Life != tc.wantLife {
				t.Fatalf("pet = %d hp, %d mp, %d life, want %d, %d, %d", pet.CurrentHP, pet.CurrentMP, pet.Life, tc.wantHP, tc.wantMP, tc.wantLife)
			}
		})
	}
}
