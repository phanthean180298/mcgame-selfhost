// Open-sourced by BaoLT

// Unit tests for boss daily application service.
package activity

import (
	"context"
	"errors"
	"testing"
	"time"

	domainactivity "mcgame-server/internal/domain/activity"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

func newTestChar(id int64) *domainchar.Character {
	char := domainchar.NewCharacter(uuid.New(), "test", 1, 1)
	char.ID = id
	char.BossDaily = map[string]interface{}{}
	return char
}

func fixedTime(t time.Time) func() time.Time {
	return func() time.Time { return t }
}

func TestGetBossDailyData_NewState(t *testing.T) {
	char := newTestChar(1)
	repo := newPremiumTestCharacterRepo(char)
	svc := NewBossDailyService(repo, zap.NewNop())
	svc.SetNowFunc(fixedTime(time.Date(2026, 4, 13, 10, 0, 0, 0, time.UTC)))

	payload, err := svc.GetBossDailyData(context.Background(), 1)
	if err != nil {
		t.Fatalf("GetBossDailyData() error = %v", err)
	}

	total, ok := payload["total"].(int)
	if !ok || total != 32 {
		t.Fatalf("total = %v, want 32", payload["total"])
	}

	data := payload["data"].(map[string]interface{})
	day, ok := data["d"].(string)
	if !ok || day == "" {
		t.Fatalf("data.d = %v, want non-empty string", data["d"])
	}

	n, ok := data["n"].(int)
	if !ok || n != 0 {
		t.Fatalf("data.n = %v, want 0", data["n"])
	}

	dfd := data["dfd"].(map[string]interface{})
	if len(dfd) != 0 {
		t.Fatalf("dfd len = %d, want 0", len(dfd))
	}
}

func TestGetBossDailyData_DailyReset(t *testing.T) {
	char := newTestChar(1)
	char.BossDaily = map[string]interface{}{
		"d":   "3|12|0",
		"n":   5,
		"now": int64(1000),
		"data": map[string]interface{}{
			"2204": map[string]interface{}{"d": "3|12|0", "n": 2},
		},
		"dfd": map[string]interface{}{
			"2204": 2204,
		},
	}
	repo := newPremiumTestCharacterRepo(char)
	svc := NewBossDailyService(repo, zap.NewNop())
	svc.SetNowFunc(fixedTime(time.Date(2026, 4, 13, 10, 0, 0, 0, time.UTC)))

	payload, err := svc.GetBossDailyData(context.Background(), 1)
	if err != nil {
		t.Fatalf("GetBossDailyData() error = %v", err)
	}

	data := payload["data"].(map[string]interface{})
	n := data["n"].(int)
	if n != 0 {
		t.Fatalf("after reset n = %d, want 0", n)
	}

	dfd := data["dfd"].(map[string]interface{})
	if len(dfd) != 0 {
		t.Fatalf("after reset dfd len = %d, want 0", len(dfd))
	}
}

func TestGetBossDailyData_CharacterNotFound(t *testing.T) {
	repo := newPremiumTestCharacterRepo()
	svc := NewBossDailyService(repo, zap.NewNop())

	_, err := svc.GetBossDailyData(context.Background(), 999)
	if err == nil {
		t.Fatal("expected error for missing character")
	}
}

func TestBossDailyBattle_Type1Success(t *testing.T) {
	char := newTestChar(1)
	repo := newPremiumTestCharacterRepo(char)
	svc := NewBossDailyService(repo, zap.NewNop())
	now := time.Date(2026, 4, 13, 10, 0, 0, 0, time.UTC)
	svc.SetNowFunc(fixedTime(now))

	err := svc.BossDailyBattle(context.Background(), 1, 2204)
	if err != nil {
		t.Fatalf("BossDailyBattle() error = %v", err)
	}

	updated, _ := repo.FindByID(context.Background(), 1)
	bd := updated.BossDaily
	data := bd["data"].(map[string]interface{})
	entry := data["2204"].(map[string]interface{})
	if entry["n"].(int) != 1 {
		t.Fatalf("entry.n = %v, want 1", entry["n"])
	}

	n := bd["n"].(int)
	if n != 1 {
		t.Fatalf("used count = %d, want 1", n)
	}

	dfd := bd["dfd"].(map[string]interface{})
	if dfd["2204"].(int) != 2204 {
		t.Fatalf("dfd[2204] = %v, want 2204", dfd["2204"])
	}
}

func handbookChar(total int, perBoss map[string]interface{}) *domainchar.Character {
	char := newTestChar(1)
	char.BossDaily = map[string]interface{}{"d": "3|13|1", "n": total, "data": perBoss, "dfd": map[string]interface{}{}}
	return char
}

func handbookService(char *domainchar.Character) *BossDailyService {
	svc := NewBossDailyService(newPremiumTestCharacterRepo(char), zap.NewNop())
	svc.SetNowFunc(fixedTime(time.Date(2026, 4, 13, 10, 0, 0, 0, time.UTC)))
	return svc
}

func TestBossDailyBattle_EveryBossFourTimesADay(t *testing.T) {
	for _, bossID := range []int{2204, 2221, 2265} {
		svc := handbookService(handbookChar(0, map[string]interface{}{}))
		for fight := 1; fight <= 4; fight++ {
			if err := svc.BossDailyBattle(context.Background(), 1, bossID); err != nil {
				t.Fatalf("boss %d, fight %d: %v", bossID, fight, err)
			}
		}
		if err := svc.BossDailyBattle(context.Background(), 1, bossID); !errors.Is(err, ErrBossFightsUsed) {
			t.Fatalf("boss %d, fifth fight: %v, want ErrBossFightsUsed", bossID, err)
		}
	}
}

func TestBossDailyBattle_TotalOfTheDay(t *testing.T) {
	svc := handbookService(handbookChar(31, map[string]interface{}{}))
	if err := svc.BossDailyBattle(context.Background(), 1, 2204); err != nil {
		t.Fatalf("fight 32: %v", err)
	}
	if err := svc.BossDailyBattle(context.Background(), 1, 2205); !errors.Is(err, ErrHandbookFightsUsed) {
		t.Fatalf("fight 33: %v, want ErrHandbookFightsUsed", err)
	}
}

func TestBossDaily_VIPAddsToTheTotalOnly(t *testing.T) {
	right := models.PmRightTemplate{ID: 29, Type: 3, Value3: 1, Value4: 1, Value5: 1, Value6: 2, Value7: 2, Value8: 2, Value9: 3}
	for level, want := range map[int]int{0: 32, 2: 32, 3: 33, 6: 34, 9: 35} {
		char := handbookChar(32, map[string]interface{}{})
		expires := time.Date(2026, 5, 1, 0, 0, 0, 0, time.UTC)
		char.VIPType, char.VIPExpiresAt = level, &expires
		svc := handbookService(char)
		svc.SetGameDataManager(newPremiumPMRightManager(t, right))
		payload, err := svc.GetBossDailyData(context.Background(), 1)
		if err != nil {
			t.Fatal(err)
		}
		if payload["total"] != want || payload["each"] != 4 {
			t.Errorf("VIP %d: total %v, each %v, want %d and 4", level, payload["total"], payload["each"], want)
		}
		if err := svc.BossDailyBattle(context.Background(), 1, 2204); (err == nil) != (want > 32) {
			t.Errorf("VIP %d, fight 33: %v", level, err)
		}
	}
}

func TestBossDaily_LimitsOfTheAdminPage(t *testing.T) {
	svc := handbookService(handbookChar(0, map[string]interface{}{}))
	svc.SetLimits(func() domainactivity.HandbookLimits { return domainactivity.HandbookLimits{EachBoss: 1, PerDay: 2} })
	if err := svc.BossDailyBattle(context.Background(), 1, 2204); err != nil {
		t.Fatal(err)
	}
	if err := svc.BossDailyBattle(context.Background(), 1, 2204); !errors.Is(err, ErrBossFightsUsed) {
		t.Fatalf("second fight: %v, want ErrBossFightsUsed", err)
	}
}

func TestBossDailyBattle_OldRestOfAHighBossIsForgotten(t *testing.T) {
	now := time.Date(2026, 4, 13, 10, 0, 0, 0, time.UTC)
	svc := handbookService(handbookChar(1, map[string]interface{}{"2265": map[string]interface{}{"t": now.UnixMilli()}}))
	if err := svc.BossDailyBattle(context.Background(), 1, 2265); err != nil {
		t.Fatalf("BossDailyBattle() error = %v", err)
	}
}

func TestBossDailyBattle_InvalidBossID(t *testing.T) {
	char := newTestChar(1)
	repo := newPremiumTestCharacterRepo(char)
	svc := NewBossDailyService(repo, zap.NewNop())

	err := svc.BossDailyBattle(context.Background(), 1, 9999)
	if err == nil {
		t.Fatal("expected error for invalid boss ID")
	}
}

func TestBossDailyBattle_DailyResetOnBattle(t *testing.T) {
	char := newTestChar(1)
	char.BossDaily = map[string]interface{}{
		"d":   "3|12|0",
		"n":   5,
		"now": int64(1000),
		"data": map[string]interface{}{
			"2204": map[string]interface{}{"d": "3|12|0", "n": 2},
		},
		"dfd": map[string]interface{}{
			"2204": 2204,
		},
	}
	repo := newPremiumTestCharacterRepo(char)
	svc := NewBossDailyService(repo, zap.NewNop())
	svc.SetNowFunc(fixedTime(time.Date(2026, 4, 13, 10, 0, 0, 0, time.UTC)))

	err := svc.BossDailyBattle(context.Background(), 1, 2204)
	if err != nil {
		t.Fatalf("BossDailyBattle() error = %v", err)
	}

	updated, _ := repo.FindByID(context.Background(), 1)
	data := updated.BossDaily["data"].(map[string]interface{})
	entry := data["2204"].(map[string]interface{})
	if entry["n"].(int) != 1 {
		t.Fatalf("after reset+battle, n = %v, want 1", entry["n"])
	}
}

func TestBossDailyFinishByCard_IsClosed(t *testing.T) {
	char := newTestChar(1)
	char.BossDaily = map[string]interface{}{
		"d":   "3|13|1",
		"n":   1,
		"now": int64(1000),
		"data": map[string]interface{}{
			"2204": map[string]interface{}{"d": "3|13|1", "n": 1},
		},
		"dfd": map[string]interface{}{
			"2204": 2204,
		},
	}
	repo := newPremiumTestCharacterRepo(char)
	svc := NewBossDailyService(repo, zap.NewNop())

	err := svc.BossDailyFinishByCard(context.Background(), 1, 2204)
	if !errors.Is(err, ErrQuickFightClosed) {
		t.Fatalf("BossDailyFinishByCard() error = %v, want ErrQuickFightClosed", err)
	}
}

func TestBossDailyFinishByCard_BossNotDefeated(t *testing.T) {
	char := newTestChar(1)
	char.BossDaily = map[string]interface{}{
		"d":    "3|13|1",
		"n":    0,
		"now":  int64(1000),
		"data": map[string]interface{}{},
		"dfd":  map[string]interface{}{},
	}
	repo := newPremiumTestCharacterRepo(char)
	svc := NewBossDailyService(repo, zap.NewNop())

	err := svc.BossDailyFinishByCard(context.Background(), 1, 2204)
	if err == nil {
		t.Fatal("expected error when boss not defeated today")
	}
}

func TestBossDailyFinishByCard_InvalidBossID(t *testing.T) {
	char := newTestChar(1)
	repo := newPremiumTestCharacterRepo(char)
	svc := NewBossDailyService(repo, zap.NewNop())

	err := svc.BossDailyFinishByCard(context.Background(), 1, 9999)
	if err == nil {
		t.Fatal("expected error for invalid boss ID")
	}
}
