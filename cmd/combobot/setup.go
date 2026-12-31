// Makes two plain characters of level 160 for the blows that are not critical, because the great archer always hits critically:
// an archer with the ten skills of the chain and Điên Ma (+8 critical) and a healer with all points in stamina. No gear, class rank 5, skills of level 10.
// Both are made on local test accounts beside the characters already there, and "-unmake" deletes them again.
package main

import (
	"context"
	"fmt"

	appchar "mcgame-server/internal/application/character"
	"mcgame-server/internal/application/skill"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/infrastructure/config"
	"mcgame-server/internal/infrastructure/persistence/postgres"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

const (
	plainLevel    = 160
	plainRank     = 5
	duelMap       = 20
	duelX         = 600
	duelY         = 1200
	healSkill     = 1912
	criticalSkill = 4905
)

type plain struct {
	account, name, spend string
	class                int
	skills               []int
}

var plainOnes = []plain{
	{"client3", "BotXaThu", "stamina", 4, []int{1798, 1808, 1818, 1828, 1838, 1849, 1861, 1871, 1881, 1891, criticalSkill}},
	{"client1", "BotBiaTap", "stamina", 3, []int{healSkill}},
}

func setup(ctx context.Context, makeThem bool) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	log := zap.NewNop()
	db, err := postgres.NewDatabase(cfg.Database, log)
	if err != nil {
		return err
	}
	defer db.Close()
	data := gamedata.NewManager(postgres.NewGameDataRepository(db), log)
	if err := data.LoadAll(ctx); err != nil {
		return err
	}
	characters := postgres.NewCharacterRepository(db)
	skills := skill.NewService(postgres.NewSkillRepository(db), log)
	skills.SetCharacterRepository(characters)
	skills.SetGameDataManager(data)
	creator := appchar.NewService(characters, log)
	creator.SetGameDataManager(data)
	creator.SetSkillLearner(skills)
	for _, p := range plainOnes {
		var account uuid.UUID
		if err := db.Pool().QueryRow(ctx, `select id from public.accounts where username = $1`, p.account).Scan(&account); err != nil {
			return err
		}
		old, err := characters.FindByAccountID(ctx, account)
		if err != nil {
			return err
		}
		for _, c := range old {
			if c.Name == p.name {
				if err := creator.Delete(ctx, account, c.ID); err != nil {
					return err
				}
			}
		}
		if !makeThem {
			continue
		}
		char, err := creator.Create(ctx, &appchar.CreateRequest{AccountID: account, Name: p.name, ClassID: p.class, Gender: 1})
		if err != nil {
			return err
		}
		char.RaiseLevelTo(plainLevel)
		for p.spend != "" && char.AttrPoints > 0 && char.AllocateAttribute(p.spend) {
		}
		char.ClassRank = plainRank
		char.RecalculateStats()
		char.MapID, char.PosX, char.PosY = duelMap, duelX, duelY
		char.CurrentHP, char.CurrentMP = char.MaxHP, char.MaxMP
		if err := characters.Update(ctx, char); err != nil {
			return err
		}
		for _, id := range p.skills {
			if _, err := skills.GrantSkillUnchecked(ctx, char.ID, id); err != nil {
				return fmt.Errorf("skill %d: %w", id, err)
			}
		}
		fmt.Println(p.account, p.name, char.ID, "health", char.MaxHP, "mana", char.MaxMP, "points left", char.AttrPoints)
	}
	return nil
}
