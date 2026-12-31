// The services of the game server that decide how strong a character is, joined the way cmd/gameserver joins them,
// without the network. For test characters that are not signed in.
package main

import (
	"context"

	"mcgame-server/internal/application/buff"
	appchar "mcgame-server/internal/application/character"
	"mcgame-server/internal/application/dress"
	"mcgame-server/internal/application/heiyaoshi"
	"mcgame-server/internal/application/imprint"
	"mcgame-server/internal/application/item"
	"mcgame-server/internal/application/monsterheart"
	"mcgame-server/internal/application/pet"
	"mcgame-server/internal/application/skill"
	"mcgame-server/internal/application/soul"
	"mcgame-server/internal/application/statfeature"
	apptitle "mcgame-server/internal/application/title"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/infrastructure/config"
	"mcgame-server/internal/infrastructure/persistence/postgres"

	"go.uber.org/zap"
)

type world struct {
	db         *postgres.Database
	data       *gamedata.Manager
	characters domainchar.Repository
	features   domainfeature.Repository
	creator    *appchar.Service
	items      *item.Service
	itemRepo   domainitem.Repository
	petRepo    domainpet.Repository
	pets       *pet.Service
	skills     *skill.Service
	hearts     *monsterheart.Service
	bonuses    *statfeature.Service
	carving    *heiyaoshi.Service
	activities *postgres.ActivityStateRepository
	progress   *postgres.StatFeatureRepository
}

func openWorld(ctx context.Context, log *zap.Logger) (*world, error) {
	cfg, err := config.Load()
	if err != nil {
		return nil, err
	}
	db, err := postgres.NewDatabase(cfg.Database, log)
	if err != nil {
		return nil, err
	}
	data := gamedata.NewManager(postgres.NewGameDataRepository(db), log)
	if err := data.LoadAll(ctx); err != nil {
		db.Close()
		return nil, err
	}
	if err := heiyaoshi.InitFromGameData(data); err != nil {
		db.Close()
		return nil, err
	}
	characters, itemRepo := postgres.NewCharacterRepository(db), postgres.NewItemRepository(db)
	activities := postgres.NewActivityStateRepository(db)
	features := postgres.NewStatFeatureRepository(db)
	bonuses := statfeature.NewService(features, log)
	bonuses.SetGameDataManager(data)
	bonuses.SetClassFinder(characters)
	bonuses.SetImprints(imprint.NewService(activities, data, characters))
	items := item.NewService(itemRepo, log)
	items.SetCharacterRepository(characters)
	items.SetGameDataManager(data)
	items.SetCharacterBonusProvider(bonuses)
	runes := dress.NewDecoHoleService(features, characters, data, log)
	items.AddCharacterBonusProvider(runes)
	items.AddCharacterBonusProvider(buff.NewService(postgres.NewBuffRepository(db), data, log))
	titles := apptitle.NewService(postgres.NewTitleRepository(db), log)
	titles.SetGameDataProvider(data)
	items.AddCharacterBonusProvider(titles)
	items.AddCharacterBonusProvider(dress.NewService(characters, data, log))
	hearts := monsterheart.NewService(features, log)
	hearts.SetForge(data, characters)
	items.AddCharacterBonusProvider(hearts)
	petRepo := postgres.NewPetRepository(db)
	pets := pet.NewService(petRepo, log)
	pets.SetCharacterRepository(characters)
	pets.SetItemRepository(itemRepo)
	pets.SetGameDataManager(data)
	pets.SetFeatureBonusProvider(bonuses)
	pets.SetRuneBonusProvider(runes)
	pets.SetSoulProvider(soul.NewService(features, characters, data, log))
	items.SetPetService(pets)
	skills := skill.NewService(postgres.NewSkillRepository(db), log)
	skills.SetCharacterRepository(characters)
	skills.SetGameDataManager(data)
	items.AddCharacterBonusProvider(skills)
	items.AddCharacterBonusProvider(pets)
	pets.SetOwnerPassiveProvider(skills)
	creator := appchar.NewService(characters, log)
	creator.SetGameDataManager(data)
	creator.SetSkillLearner(skills)
	return &world{db: db, data: data, characters: characters, features: features, creator: creator, items: items,
		itemRepo: itemRepo, petRepo: petRepo, pets: pets, skills: skills, hearts: hearts, bonuses: bonuses,
		carving: heiyaoshi.NewService(features, creator, log), activities: activities, progress: features}, nil
}
