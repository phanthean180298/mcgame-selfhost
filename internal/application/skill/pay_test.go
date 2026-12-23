// Open-sourced by BaoLT

// Costs of skills: taken once, refused when short, one level at a time, guild level required.
package skill

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainskill "mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata/models"
)

type openedSkills []int

func (o openedSkills) GetGuildSkillIDs(context.Context, int64) ([]int, error) { return o, nil }

func newPaidSkillService(t *testing.T, char *domainchar.Character, opened openedSkills, owned ...*domainskill.CharacterSkill) *Service {
	t.Helper()
	service := newNormalSkillTestService(t, char, newLifeSkillTestRepo(owned...))
	row := func(id, level, env int, code string) json.RawMessage {
		return lifeSkillRawJSON(t, map[string]interface{}{"id": id, "name": code, "type": 11, "use_env": env, "level": level,
			"req_level": 1, "req_class": "|1|", "code_name": code, "exp_skill": 100, "price": 50, "cost_guild_contrib": 10})
	}
	rows := []json.RawMessage{row(1, 1, 3, "train"), row(2, 2, 3, "train"), row(3, 3, 3, "train"), row(11, 1, 4, "guild"), row(12, 2, 4, "guild")}
	if err := service.gameData.GetCache().LoadTable(models.TableSkill, rows); err != nil {
		t.Fatal(err)
	}
	service.SetGuildSkillSource(opened)
	return service
}

func TestTrainingSkillIsPaidOnce(t *testing.T) {
	char := &domainchar.Character{ID: 1, ClassID: 1, Level: 20, Experience: 250, Money: 60, MoneyBind: 50, GuildContrib: 20}
	service := newPaidSkillService(t, char, nil)
	if _, err := service.LearnTrainingSkill(context.Background(), 1, 1); err != nil {
		t.Fatal(err)
	}
	if char.Experience != 150 || char.MoneyBind != 0 || char.Money != 60 || char.GuildContrib != 10 {
		t.Fatalf("wrong cost: %+v", char)
	}
	if _, err := service.LearnTrainingSkill(context.Background(), 1, 1); !errors.Is(err, ErrSkillAlreadyLearned) {
		t.Fatalf("second learn: %v", err)
	}
	if _, err := service.UpgradeSkill(context.Background(), 1, 3); !errors.Is(err, ErrSkillLevelOrder) {
		t.Fatalf("skipped level: %v", err)
	}
	if _, err := service.UpgradeSkill(context.Background(), 1, 2); err != nil {
		t.Fatal(err)
	}
	if char.Experience != 50 || char.Money != 10 || char.GuildContrib != 0 {
		t.Fatalf("wrong upgrade cost: %+v", char)
	}
	if _, err := service.UpgradeSkill(context.Background(), 1, 3); !errors.Is(err, ErrLifeSkillExperienceNotEnough) {
		t.Fatalf("short of experience: %v", err)
	}
	if char.Experience != 50 || char.Money != 10 {
		t.Fatalf("refusal still charged: %+v", char)
	}
}

func TestUpgradeRefusesUnownedSkill(t *testing.T) {
	char := &domainchar.Character{ID: 1, ClassID: 1, Level: 20, Experience: 1000, Money: 1000}
	if _, err := newPaidSkillService(t, char, nil).UpgradeSkill(context.Background(), 1, 1); !errors.Is(err, ErrSkillNotLearned) {
		t.Fatalf("got %v", err)
	}
}

func TestGuildSkillNeedsOpenedLevel(t *testing.T) {
	guild := int64(5)
	char := &domainchar.Character{ID: 1, ClassID: 1, Level: 20, Experience: 1000, Money: 1000, GuildContrib: 100, GuildID: &guild}
	service := newPaidSkillService(t, char, openedSkills{11})
	if _, err := service.LearnTrainingSkill(context.Background(), 1, 11); err == nil {
		t.Fatal("guild skill learned as a training skill")
	}
	if _, err := service.LearnGuildSkill(context.Background(), 1, 11); err != nil {
		t.Fatal(err)
	}
	if _, err := service.UpgradeSkill(context.Background(), 1, 12); !errors.Is(err, ErrGuildSkillNotOpened) {
		t.Fatalf("got %v", err)
	}
	char.GuildID = nil
	if _, err := newPaidSkillService(t, char, openedSkills{11}).LearnGuildSkill(context.Background(), 1, 11); !errors.Is(err, ErrGuildSkillNotOpened) {
		t.Fatalf("no guild: %v", err)
	}
}
