// Food and experience buffs: a second use adds to what is left, battle buffs run out with their last
// battle, the higher experience rate counts, and level foods give the stated part of the level.
package buff

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	domainbuff "mcgame-server/internal/domain/buff"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type memoryBuffs map[int]*domainbuff.Buff

func (m memoryBuffs) ListByCharacter(context.Context, int64) ([]*domainbuff.Buff, error) {
	out := make([]*domainbuff.Buff, 0, len(m))
	for _, b := range m {
		out = append(out, b)
	}
	return out, nil
}

func (m memoryBuffs) GetByID(_ context.Context, id int64) (*domainbuff.Buff, error) {
	return m[int(id)], nil
}

func (m memoryBuffs) Upsert(_ context.Context, b *domainbuff.Buff) (*domainbuff.Buff, error) {
	stored := *b
	stored.ID = int64(b.BuffID)
	m[b.BuffID] = &stored
	return &stored, nil
}

func (m memoryBuffs) Delete(_ context.Context, id int64) error {
	delete(m, int(id))
	return nil
}

func (m memoryBuffs) DeleteExpired(context.Context, int64, time.Time) (int64, error) { return 0, nil }

type levelOf int

func (l levelOf) FindByID(_ context.Context, id int64) (*domainchar.Character, error) {
	return &domainchar.Character{ID: id, Level: int(l)}, nil
}

func foodService(t *testing.T, level int, buffIDs ...int) (*Service, memoryBuffs) {
	t.Helper()
	rows := make([]json.RawMessage, 0, len(buffIDs))
	for _, id := range buffIDs {
		raw, err := json.Marshal(models.BuffTemplate{ID: int64(id)})
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, raw)
	}
	data := gamedata.NewManager(nil, zap.NewNop())
	if err := data.GetCache().LoadTable(models.TableBuff, rows); err != nil {
		t.Fatal(err)
	}
	repo := memoryBuffs{}
	service := NewService(repo, data, zap.NewNop())
	service.SetCharacterFinder(levelOf(level))
	return service, repo
}

func startBuff(t *testing.T, s *Service, req AddRequest) *domainbuff.Buff {
	t.Helper()
	b, err := s.AddOrRefresh(context.Background(), 1, req)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func timed(buffID int, length time.Duration) AddRequest {
	return AddRequest{BuffID: buffID, BuffType: domainbuff.TypeTimed, Duration: length, Extend: true}
}

func inBattles(buffID, battles int) AddRequest {
	return AddRequest{BuffID: buffID, BuffType: domainbuff.TypeBattle, BattlesLeft: &battles, Extend: true}
}

func TestSecondUseAddsToWhatIsLeft(t *testing.T) {
	s, _ := foodService(t, 1, ExpHalfMore, 268)
	startBuff(t, s, timed(ExpHalfMore, time.Hour))
	left := time.Until(*startBuff(t, s, timed(ExpHalfMore, 3*time.Hour)).ExpiresAt)
	if left < 4*time.Hour-time.Minute || left > 4*time.Hour {
		t.Fatalf("time left = %v, want 4h", left)
	}
	startBuff(t, s, inBattles(268, 5))
	if b := startBuff(t, s, inBattles(268, 5)); *b.BattlesLeft != 10 {
		t.Fatalf("battles left = %d, want 10", *b.BattlesLeft)
	}
	if _, err := s.AddOrRefresh(context.Background(), 1, timed(268, time.Hour)); err != ErrBuffOtherLength {
		t.Fatalf("error = %v, want ErrBuffOtherLength", err)
	}
}

func TestBattleBuffsRunOut(t *testing.T) {
	s, repo := foodService(t, 1, ExpHalfMore, 268)
	startBuff(t, s, timed(ExpHalfMore, time.Hour))
	startBuff(t, s, inBattles(268, 2))
	for _, want := range []int{1, 0} {
		changed := s.SpendBattle(context.Background(), 1)
		if len(changed) != 1 || changed[0].BuffID != 268 || *changed[0].BattlesLeft != want {
			t.Fatalf("changed = %+v, want buff 268 with %d left", changed, want)
		}
	}
	if changed := s.SpendBattle(context.Background(), 1); len(changed) != 0 || len(repo) != 1 {
		t.Fatalf("changed = %v, buffs = %d", changed, len(repo))
	}
}

func TestHigherExperienceRateCounts(t *testing.T) {
	s, _ := foodService(t, 1, ExpHalfMore, ExpTriple, PetExpTriple)
	steps := []struct {
		buffID         int
		character, pet float64
	}{{0, 1, 1}, {ExpHalfMore, 1.5, 1.5}, {PetExpTriple, 1.5, 3}, {ExpTriple, 3, 3}}
	for _, step := range steps {
		if step.buffID != 0 {
			startBuff(t, s, timed(step.buffID, time.Hour))
		}
		if character, pet := s.ExpRates(context.Background(), 1); character != step.character || pet != step.pet {
			t.Fatalf("after buff %d rates = %v, %v", step.buffID, character, pet)
		}
	}
}

func TestLevelFoodGivesPartOfTheLevel(t *testing.T) {
	s, _ := foodService(t, 80, 1693, 1702)
	startBuff(t, s, timed(1693, time.Hour))
	startBuff(t, s, timed(1702, time.Hour))
	bonuses := s.AggregateCharacterStatBonuses(context.Background(), 1)
	want := map[int]float64{domainchar.PropHit: 10, domainchar.PropResiPoison: 8, domainchar.PropResiRage: 8, domainchar.PropDodge: 0}
	for prop, value := range want {
		if got := float64(bonuses.Flat[prop]) + bonuses.Float[prop]; got != value {
			t.Errorf("prop %d = %v, want %v", prop, got, value)
		}
	}
}
