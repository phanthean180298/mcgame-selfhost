// Makes the test character: level, vigor, a little gold, life skills, rod, gloves and one gathering quest.
package main

import (
	"context"
	"fmt"

	appchar "mcgame-server/internal/application/character"
	"mcgame-server/internal/application/item"
	"mcgame-server/internal/application/skill"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/infrastructure/config"
	"mcgame-server/internal/infrastructure/persistence/postgres"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

const (
	botLevel    = 60
	botGold     = 100
	botMoney    = 1000000
	flowerQuest = 3817
	flowerItem  = 1985
	flowerNeed  = 10
)

var (
	lifeSkills = []int{4932, 4964, 4974}
	tools      = []int{1127, 2275}
)

func makeCharacter(ctx context.Context, mapID int) error {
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
	items := item.NewService(postgres.NewItemRepository(db), log)
	items.SetCharacterRepository(characters)
	items.SetGameDataManager(data)
	creator := appchar.NewService(characters, log)
	creator.SetGameDataManager(data)
	creator.SetSkillLearner(skills)

	var account uuid.UUID
	if err := db.Pool().QueryRow(ctx, `select id from public.accounts where username = $1`, botAccount).Scan(&account); err != nil {
		return err
	}
	old, err := characters.FindByAccountID(ctx, account)
	if err != nil {
		return err
	}
	for _, c := range old {
		if c.Name == botName {
			if err := creator.Delete(ctx, account, c.ID); err != nil {
				return err
			}
		}
	}
	char, err := creator.Create(ctx, &appchar.CreateRequest{AccountID: account, Name: botName, ClassID: 1, Gender: 1})
	if err != nil {
		return err
	}
	char.RaiseLevelTo(botLevel)
	char.RecalculateStats()
	char.Gold, char.MoneyBind, char.MapID = botGold, botMoney, mapID
	char.CurrentHP, char.CurrentMP = char.MaxHP, char.MaxMP
	if err := characters.Update(ctx, char); err != nil {
		return err
	}
	for _, id := range lifeSkills {
		if _, err := skills.GrantSkillUnchecked(ctx, char.ID, id); err != nil {
			return fmt.Errorf("skill %d: %w", id, err)
		}
	}
	for _, id := range tools {
		added, err := items.AddItemWithBind(ctx, char.ID, id, domainitem.ItemTypeEquipment, 1, true)
		if err != nil {
			return fmt.Errorf("tool %d: %w", id, err)
		}
		if _, err := items.EquipItem(ctx, char.ID, added.ID, -1); err != nil {
			return fmt.Errorf("wear %d: %w", id, err)
		}
	}
	need := quest.Objective{Type: quest.ObjectiveCollectItem, Target: flowerItem, Required: flowerNeed, ItemTableType: quest.TableIDItemTemplate}
	if err := postgres.NewQuestRepository(db).Save(ctx, quest.NewQuestProgress(char.ID, flowerQuest, []quest.Objective{need})); err != nil {
		return err
	}
	fmt.Println("character", char.ID, "map", mapID)
	return nil
}
