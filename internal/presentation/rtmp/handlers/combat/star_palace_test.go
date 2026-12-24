// Open-sourced by BaoLT

package combat

import (
	"testing"

	appstarinstance "mcgame-server/internal/application/starinstance"
	combatdomain "mcgame-server/internal/domain/combat"
)

func TestOnlyTheTwinsAreImmuneAndEachToOneKind(t *testing.T) {
	want := map[int64]combatdomain.RoundEffect{
		460: combatdomain.EffectImmunePhysical, 1161: combatdomain.EffectImmuneMagic,
	}
	for sid := 1; sid <= 12; sid++ {
		palace, ok := appstarinstance.PalaceOf(sid)
		if !ok {
			t.Fatalf("palace %d has nobody in it", sid)
		}
		for _, id := range append(append([]int{}, palace.Bosses...), palace.Guards...) {
			enemy := combatdomain.NewParticipant("e", "e", combatdomain.SideEnemy, true)
			enemy.EntityID = int64(id)
			guardTwins([]*combatdomain.Participant{nil, enemy})
			effect, immune := want[int64(id)]
			if immune != (len(enemy.RoundBuffs) == 1) || (immune && enemy.RoundBuffs[0].Effect != effect) {
				t.Fatalf("creature %d: %+v", id, enemy.RoundBuffs)
			}
		}
	}
}
