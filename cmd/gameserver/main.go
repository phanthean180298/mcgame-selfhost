// Open-sourced by BaoLT

// MCGame server entry point with multi-gateway architecture support.
// Supports three modes: monolith (single server), main (registry + auth), line (game).
// Wires all dependencies and handles graceful shutdown with signal handling.
package main

import (
	"context"
	"fmt"
	"math/rand/v2"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"go.uber.org/zap"

	appachievement "mcgame-server/internal/application/achievement"
	appactivity "mcgame-server/internal/application/activity"
	appastrology "mcgame-server/internal/application/astrology"
	appauth "mcgame-server/internal/application/auth"
	"mcgame-server/internal/application/autotask"
	appawaken "mcgame-server/internal/application/awaken"
	"mcgame-server/internal/application/bandits"
	appbattle "mcgame-server/internal/application/battle"
	appbossloot "mcgame-server/internal/application/bossloot"
	appbuff "mcgame-server/internal/application/buff"
	appcenter "mcgame-server/internal/application/center"
	appchar "mcgame-server/internal/application/character"
	appcombat "mcgame-server/internal/application/combat"
	"mcgame-server/internal/application/corridor"
	appdailysignin "mcgame-server/internal/application/dailysignin"
	"mcgame-server/internal/application/demonhall"
	appdonate "mcgame-server/internal/application/donate"
	"mcgame-server/internal/application/dongxuan"
	appdress "mcgame-server/internal/application/dress"
	appevents "mcgame-server/internal/application/events"
	appexplorermedal "mcgame-server/internal/application/explorermedal"
	appfairy "mcgame-server/internal/application/fairy"
	appfarm "mcgame-server/internal/application/farm"
	"mcgame-server/internal/application/gemplaza"
	appgiftcode "mcgame-server/internal/application/giftcode"
	appgroup "mcgame-server/internal/application/group"
	appguild "mcgame-server/internal/application/guild"
	appheiyaoshi "mcgame-server/internal/application/heiyaoshi"
	"mcgame-server/internal/application/imprint"
	appitem "mcgame-server/internal/application/item"
	applotto "mcgame-server/internal/application/lotto"
	appmagiccrystal "mcgame-server/internal/application/magiccrystal"
	appmagicweapon "mcgame-server/internal/application/magicweapon"
	appmail "mcgame-server/internal/application/mail"
	appmarriage "mcgame-server/internal/application/marriage"
	"mcgame-server/internal/application/maze"
	appmedal "mcgame-server/internal/application/medal"
	"mcgame-server/internal/application/mentor"
	"mcgame-server/internal/application/merchants"
	"mcgame-server/internal/application/minigame"
	"mcgame-server/internal/application/mirage"
	appmoderation "mcgame-server/internal/application/moderation"
	appmonsterheart "mcgame-server/internal/application/monsterheart"
	appmount "mcgame-server/internal/application/mount"
	appmystre "mcgame-server/internal/application/mysterytreasure"
	"mcgame-server/internal/application/nineboss"
	"mcgame-server/internal/application/outbreak"
	apppet "mcgame-server/internal/application/pet"
	apppetarena "mcgame-server/internal/application/petarena"
	apppetstone "mcgame-server/internal/application/petstone"
	apppettalent "mcgame-server/internal/application/pettalent"
	apppk "mcgame-server/internal/application/pk"
	appprabuff "mcgame-server/internal/application/prabuff"
	appprs "mcgame-server/internal/application/prs"
	appquest "mcgame-server/internal/application/quest"
	appranking "mcgame-server/internal/application/ranking"
	apprune "mcgame-server/internal/application/rune"
	appscene "mcgame-server/internal/application/scene"
	appsb "mcgame-server/internal/application/scheduleboss"
	"mcgame-server/internal/application/scoreboard"
	"mcgame-server/internal/application/sendcombine"
	appshop "mcgame-server/internal/application/shop"
	appskill "mcgame-server/internal/application/skill"
	appsnapshot "mcgame-server/internal/application/snapshot"
	appsocial "mcgame-server/internal/application/social"
	appsoul "mcgame-server/internal/application/soul"
	appsoultrain "mcgame-server/internal/application/soultrain"
	appstar "mcgame-server/internal/application/star"
	appstarinstance "mcgame-server/internal/application/starinstance"
	appstatfeature "mcgame-server/internal/application/statfeature"
	appstoneseal "mcgame-server/internal/application/stoneseal"
	appsupport "mcgame-server/internal/application/support"
	apptitle "mcgame-server/internal/application/title"
	"mcgame-server/internal/application/tower"
	apptrade "mcgame-server/internal/application/trade"
	"mcgame-server/internal/application/training"
	"mcgame-server/internal/application/treasurearena"
	"mcgame-server/internal/application/treasurehunt"
	"mcgame-server/internal/application/trials"
	"mcgame-server/internal/application/tripletown"
	"mcgame-server/internal/application/tula"
	appwarsprite "mcgame-server/internal/application/warsprite"
	appwedding "mcgame-server/internal/application/wedding"
	domainchar "mcgame-server/internal/domain/character"
	domainguild "mcgame-server/internal/domain/guild"
	"mcgame-server/internal/domain/identity"
	"mcgame-server/internal/domain/npcplan"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/infrastructure/adminhttp"
	"mcgame-server/internal/infrastructure/cache"
	"mcgame-server/internal/infrastructure/config"
	"mcgame-server/internal/infrastructure/config/store"
	"mcgame-server/internal/infrastructure/logger"
	"mcgame-server/internal/infrastructure/metrics"
	"mcgame-server/internal/infrastructure/persistence/memory"
	"mcgame-server/internal/infrastructure/persistence/postgres"
	redisstore "mcgame-server/internal/infrastructure/persistence/redis"
	infraredis "mcgame-server/internal/infrastructure/redis"
	"mcgame-server/internal/infrastructure/rtmp"
	infrasb "mcgame-server/internal/infrastructure/scheduleboss"
	"mcgame-server/internal/presentation/rtmp/chatfmt"
	achievementhandler "mcgame-server/internal/presentation/rtmp/handlers/achievement"
	activityhandler "mcgame-server/internal/presentation/rtmp/handlers/activity"
	astrologyhandler "mcgame-server/internal/presentation/rtmp/handlers/astrology"
	authhandler "mcgame-server/internal/presentation/rtmp/handlers/auth"
	"mcgame-server/internal/presentation/rtmp/handlers/autorise"
	awakenhandler "mcgame-server/internal/presentation/rtmp/handlers/awaken"
	buffhandler "mcgame-server/internal/presentation/rtmp/handlers/buff"
	characterhandler "mcgame-server/internal/presentation/rtmp/handlers/character"
	chathandler "mcgame-server/internal/presentation/rtmp/handlers/chat"
	combathandler "mcgame-server/internal/presentation/rtmp/handlers/combat"
	dailysigninhandler "mcgame-server/internal/presentation/rtmp/handlers/dailysignin"
	donatehandler "mcgame-server/internal/presentation/rtmp/handlers/donate"
	dresshandler "mcgame-server/internal/presentation/rtmp/handlers/dress"
	exchangehandler "mcgame-server/internal/presentation/rtmp/handlers/exchange"
	fairyhandler "mcgame-server/internal/presentation/rtmp/handlers/fairy"
	farmhandler "mcgame-server/internal/presentation/rtmp/handlers/farm"
	gamedatahandler "mcgame-server/internal/presentation/rtmp/handlers/gamedata"
	giftcodehandler "mcgame-server/internal/presentation/rtmp/handlers/giftcode"
	grouphandler "mcgame-server/internal/presentation/rtmp/handlers/group"
	guildhandler "mcgame-server/internal/presentation/rtmp/handlers/guild"
	heiyaoshihandler "mcgame-server/internal/presentation/rtmp/handlers/heiyaoshi"
	itemhandler "mcgame-server/internal/presentation/rtmp/handlers/item"
	lottohandler "mcgame-server/internal/presentation/rtmp/handlers/lotto"
	magiccrystalhandler "mcgame-server/internal/presentation/rtmp/handlers/magiccrystal"
	magicweaponhandler "mcgame-server/internal/presentation/rtmp/handlers/magicweapon"
	mailhandler "mcgame-server/internal/presentation/rtmp/handlers/mail"
	marriagehandler "mcgame-server/internal/presentation/rtmp/handlers/marriage"
	medalhandler "mcgame-server/internal/presentation/rtmp/handlers/medal"
	merchanthandler "mcgame-server/internal/presentation/rtmp/handlers/merchant"
	monsterhearthandler "mcgame-server/internal/presentation/rtmp/handlers/monsterheart"
	mounthandler "mcgame-server/internal/presentation/rtmp/handlers/mount"
	mysteryexchangehandler "mcgame-server/internal/presentation/rtmp/handlers/mysteryexchange"
	mysterytreasurehandler "mcgame-server/internal/presentation/rtmp/handlers/mysterytreasure"
	npchandler "mcgame-server/internal/presentation/rtmp/handlers/npc"
	pethandler "mcgame-server/internal/presentation/rtmp/handlers/pet"
	petarenahandler "mcgame-server/internal/presentation/rtmp/handlers/petarena"
	petstonehandler "mcgame-server/internal/presentation/rtmp/handlers/petstone"
	pettalenthandler "mcgame-server/internal/presentation/rtmp/handlers/pettalent"
	pkhandler "mcgame-server/internal/presentation/rtmp/handlers/pk"
	prabuffhandler "mcgame-server/internal/presentation/rtmp/handlers/prabuff"
	prshandler "mcgame-server/internal/presentation/rtmp/handlers/prs"
	questhandler "mcgame-server/internal/presentation/rtmp/handlers/quest"
	rankinghandler "mcgame-server/internal/presentation/rtmp/handlers/ranking"
	runehandler "mcgame-server/internal/presentation/rtmp/handlers/rune"
	scenehandler "mcgame-server/internal/presentation/rtmp/handlers/scene"
	shophandler "mcgame-server/internal/presentation/rtmp/handlers/shop"
	socialhandler "mcgame-server/internal/presentation/rtmp/handlers/social"
	soulhandler "mcgame-server/internal/presentation/rtmp/handlers/soul"
	soultrainhandler "mcgame-server/internal/presentation/rtmp/handlers/soultrain"
	starhandler "mcgame-server/internal/presentation/rtmp/handlers/star"
	starinstancehandler "mcgame-server/internal/presentation/rtmp/handlers/starinstance"
	stonesealhandler "mcgame-server/internal/presentation/rtmp/handlers/stoneseal"
	stubhandler "mcgame-server/internal/presentation/rtmp/handlers/stub"
	titlehandler "mcgame-server/internal/presentation/rtmp/handlers/title"
	tradehandler "mcgame-server/internal/presentation/rtmp/handlers/trade"
	warspritehandler "mcgame-server/internal/presentation/rtmp/handlers/warsprite"
	weddinghandler "mcgame-server/internal/presentation/rtmp/handlers/wedding"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		panic("Failed to load config: " + err.Error())
	}

	log, err := logger.New(cfg.Logging, cfg.Server.Environment == "production")
	if err != nil {
		panic("Failed to create logger: " + err.Error())
	}
	defer log.Sync()

	mode := cfg.Gateway.Mode
	if mode == "" {
		mode = config.ModeMonolith
	}
	switch mode {
	case config.ModeMonolith, config.ModeLine:
	default:
		log.Fatal("Unknown gateway mode", zap.String("mode", string(mode)))
	}

	log.Info("Starting MCGame Server",
		zap.String("environment", cfg.Server.Environment),
		zap.String("name", cfg.Server.Name),
		zap.String("mode", string(mode)),
		zap.Int("line_id", cfg.Gateway.LineID))

	metrics.StartMetricsServer("2112", log)

	runGameServer(cfg, log, mode)
}

func runGameServer(cfg *config.Config, log *zap.Logger, mode config.ServerMode) {
	authDb, err := postgres.NewDatabase(cfg.AuthDatabase, log)
	if err != nil {
		log.Fatal("Failed to connect to auth database", zap.Error(err))
	}
	defer authDb.Close()

	gameDb, err := postgres.NewDatabase(cfg.Database, log)
	if err != nil {
		log.Fatal("Failed to connect to game database", zap.Error(err))
	}
	defer gameDb.Close()

	ctx := context.Background()
	configStore, err := store.New(ctx, gameDb.Pool(), log)
	if err != nil {
		log.Fatal("Failed to load runtime config from database", zap.Error(err))
	}
	defer configStore.Close()

	if mode == config.ModeLine {
		if _, ok := configStore.GatewayLine(cfg.Gateway.LineID); !ok {
			log.Fatal("Line mode requires gateway_config row matching MCGAME_GATEWAY_LINE_ID",
				zap.Int("line_id", cfg.Gateway.LineID))
		}
	}

	redisClient, err := infraredis.NewClient(cfg.Redis, log)
	if err != nil {
		log.Fatal("Failed to connect to redis", zap.Error(err))
	}
	defer redisClient.Close()

	gameDataRepo := postgres.NewGameDataRepository(gameDb)
	gameDataManager := gamedata.NewManager(gameDataRepo, log)
	if err := gameDataManager.LoadAll(ctx); err != nil {
		log.Warn("Failed to load game data (may need to run dataimport first)", zap.Error(err))
	} else {
		stats := gameDataManager.Stats()
		log.Info("Game data loaded", zap.Any("stats", stats))
	}

	if err := appheiyaoshi.InitFromGameData(gameDataManager); err != nil {
		log.Warn("failed to initialize heiyaoshi config", zap.Error(err))
	}

	accountRepo := postgres.NewAccountRepository(authDb)
	sessionRepo := postgres.NewInMemorySessionRepository()

	characterRepoBase := postgres.NewCharacterRepository(gameDb)
	characterInterfaceSettingsRepo := postgres.NewCharacterInterfaceSettingsRepository(gameDb)
	npcRepo := postgres.NewNPCRepository(gameDb)
	sceneItemRepo := postgres.NewSceneItemRepository(gameDb)
	itemRepoBase := postgres.NewItemRepository(gameDb)
	skillRepoBase := postgres.NewSkillRepository(gameDb)
	battleRepo := postgres.NewInMemoryBattleRepository()
	battleLogRepo := postgres.NewBattleLogRepository(gameDb)
	petRepoBase := postgres.NewPetRepository(gameDb)
	petArenaRepo := postgres.NewPetArenaRepository(gameDb)
	questRepoBase := postgres.NewQuestRepository(gameDb)
	questLoopRepo := postgres.NewQuestLoopRepository(gameDb)
	relationshipRepo := postgres.NewRelationshipRepository(gameDb)
	marriageRepo := postgres.NewMarriageRepository(gameDb)
	farmRepo := postgres.NewFarmRepository(gameDb)
	magicEstateRepo := postgres.NewMagicEstateRepository(gameDb)
	marriageStore := redisstore.NewMarriageStore(redisClient)
	presenceStore := redisstore.NewSocialPresenceStore(redisClient)

	playerCache := cache.NewPlayerCache(characterRepoBase, itemRepoBase, skillRepoBase, petRepoBase, questRepoBase, redisClient, log)
	if cfg.Performance.DebugLogPlayerData {
		playerCache.StartDebugLogger()
	}
	characterRepo := cache.NewCachedCharacterRepository(playerCache, characterRepoBase)
	itemRepo := cache.NewCachedItemRepository(playerCache, itemRepoBase)
	skillRepo := cache.NewCachedSkillRepository(playerCache, skillRepoBase)
	petRepo := cache.NewCachedPetRepository(playerCache, petRepoBase)
	questRepo := cache.NewCachedQuestRepository(playerCache, questRepoBase)
	playerCache.SetTransactor(gameDb)
	eventBus := appevents.NewBus(log)

	centerService := appcenter.NewService(playerCache, 60*time.Second, log)
	centerService.Start(ctx)
	go postgres.NewLedgerRepository(gameDb, log).Run(ctx)
	gmLog := postgres.NewGMLogRepository(gameDb)

	expiringStore := redisstore.NewExpiringStore(redisClient)
	playerLogs := postgres.NewPlayerLogRepository(gameDb, log)
	authService := appauth.NewService(accountRepo, sessionRepo, log)
	authService.SetLoginHistory(accountRepo)
	watchRepo := postgres.NewWatchRepository(gameDb)
	authService.SetAddressBook(watchRepo)
	charService := appchar.NewService(characterRepo, log)
	charService.SetGameDataManager(gameDataManager)
	charService.SetVigorRefiller(characterRepoBase)
	premiumService := appactivity.NewPremiumService(characterRepo, accountRepo, log)
	premiumService.SetGameDataManager(gameDataManager)
	offlineDelegationService := appactivity.NewOfflineDelegationService(characterRepo, petRepo, log)
	bossDailyService := appactivity.NewBossDailyService(characterRepo, log)
	bossDailyService.SetGameDataManager(gameDataManager)
	bossDailyService.SetLimits(configStore.HandbookLimits)
	startedActivityService := appactivity.NewStartedActivityService(postgres.NewActivityRepository(gameDb))

	// Title system: repository + service
	titleRepo := postgres.NewTitleRepository(gameDb)
	titleService := apptitle.NewService(titleRepo, log)
	titleService.SetGameDataProvider(gameDataManager)
	achievementRepo := postgres.NewAchievementRepository(gameDb)
	achievementService := appachievement.NewService(achievementRepo, log)
	achievementService.SetGameDataManager(gameDataManager)

	sceneService := appscene.NewService(characterRepo, npcRepo, sceneItemRepo, titleRepo, log)
	sceneService.SetGameDataManager(gameDataManager)
	itemService := appitem.NewService(itemRepo, log)
	itemService.SetCharacterRepository(characterRepo)
	itemService.SetGameDataManager(gameDataManager)
	itemService.SetTitleService(titleService)
	statFeatureRepo := postgres.NewStatFeatureRepository(gameDb)
	statFeatureService := appstatfeature.NewService(statFeatureRepo, log)
	statFeatureService.SetGameDataManager(gameDataManager)
	itemService.SetCharacterBonusProvider(statFeatureService)
	buffRepo := postgres.NewBuffRepository(gameDb)
	buffService := appbuff.NewService(buffRepo, gameDataManager, log)
	itemService.SetBuffService(buffService)
	itemService.AddCharacterBonusProvider(buffService)
	itemService.AddCharacterBonusProvider(titleService)
	buffService.SetCharacterFinder(characterRepo)
	farmService := appfarm.NewService(farmRepo, characterRepo, itemService, log)
	farmService.SetGameDataManager(gameDataManager)
	magicEstateService := appfarm.NewMagicEstateService(magicEstateRepo, characterRepo, relationshipRepo, gameDataManager, log)
	magicEstateService.SetLevelWeights(configStore.ManorLevelWeights)
	tradeService := apptrade.NewService(characterRepo, itemRepo, petRepo, cache.NewTradeExchange(playerCache, postgres.NewTradeRepository(gameDb)), log)

	combatService := appcombat.NewService(battleRepo, battleLogRepo, skillRepo, characterRepo, npcRepo, petRepo, log)
	combatService.SetGameDataManager(gameDataManager)
	combatService.SetEquipmentStatsProvider(itemService)
	combatService.SetLongBuffs(buffService)
	combatService.SetMarriages(marriageRepo)
	timeoutHandler := appbattle.NewTimeoutHandler(log)
	timeoutHandler.SetSkillGetter(appcombat.NewGamedataSkillAdapter(gameDataManager))
	battleService := appbattle.NewService(battleRepo, timeoutHandler, appbattle.DefaultConfig(), log)
	battleService.SetBattleFinisher(combatService)
	battleService.Start(ctx)
	petService := apppet.NewService(petRepo, log)
	petService.SetCharacterRepository(characterRepo)
	petService.SetPlaceOpener(playerCache)
	petService.SetItemRepository(itemRepo)
	petService.SetGameDataManager(gameDataManager)
	petService.SetFeatureBonusProvider(statFeatureService)
	petService.SetFoodBuffs(postgres.NewPetBuffRepository(gameDb))
	statFeatureService.SetClassFinder(characterRepo)
	offlineDelegationService.SetPetGrower(petService)
	itemService.SetPetService(petService)
	petArenaService := apppetarena.NewService(petArenaRepo, freshPets{petRepo, petService}, log)
	petArenaService.SetCharacterRepository(characterRepo)
	petArenaService.SetStage(combatService)
	wildArenaService := apppetarena.NewWildService(petArenaRepo, freshPets{petRepo, petService}, gameDataManager.IsWildPet, log)
	wildArenaService.SetCharacterRepository(characterRepo)
	wildArenaService.SetStage(combatService)
	questService := appquest.NewService(questRepo, log)
	questService.SetGameDataManager(gameDataManager)
	questService.SetCharacterRepository(characterRepo)
	questService.SetItemService(itemService)
	questService.SetPetService(petService)
	questService.SetLoopRepository(questLoopRepo)
	activityStates := postgres.NewActivityStateRepository(gameDb)
	mentors := mentor.NewService(activityStates, characterRepo)
	imprintBook := imprint.NewService(activityStates, gameDataManager, characterRepo)
	statFeatureService.SetImprints(imprintBook)
	questService.SetDailyCounts(postgres.NewDailyCountRepository(gameDb))
	questService.SetHandIn(playerCache, postgres.NewHandInRepository(gameDb).HandInForSilver)
	questService.SetSpiritRates(buffService)
	buffService.SetDailyCounts(postgres.NewDailyCountRepository(gameDb))
	questService.SetBountyBoards(postgres.NewBountyBoardRepository(gameDb))
	itemService.SetQuestService(questService)
	combatService.SetItemService(itemService)
	combatService.SetPetService(petService)
	combatService.SetQuestService(questService)
	skillService := appskill.NewService(skillRepo, log)
	skillService.SetCharacterRepository(characterRepo)
	skillService.SetGameDataManager(gameDataManager)
	itemService.AddCharacterBonusProvider(skillService)
	itemService.AddCharacterBonusProvider(petService)
	petService.SetOwnerPassiveProvider(skillService)
	itemService.SetSkillService(skillService)
	charService.SetSkillLearner(skillService)

	socialService := appsocial.NewService(relationshipRepo, relationshipRepo, log)
	marriageService := appmarriage.NewService(characterRepo, marriageRepo, marriageStore, log)
	pkService := apppk.NewService(apppk.DefaultConfig(), log)

	dispatcher := rtmp.NewRPCDispatcher(log)
	dispatcher.SetAfterCall(func(ctx context.Context, characterID string) {
		if charID, err := strconv.ParseInt(characterID, 10, 64); err == nil {
			playerCache.SaveChangedAssets(ctx, charID)
		}
	})

	rtmpServer := rtmp.NewServer(cfg.RTMP, log, dispatcher)
	rtmpServer.SetPlayerCache(playerCache)
	rtmpServer.SetChatLinkResolver(chatfmt.NewGameDataLinkResolver(gameDataManager, itemRepo))

	sbConfigRepo := postgres.NewScheduleBossConfigRepository(gameDb)
	sbStateRepo := postgres.NewScheduleBossStateRepository(gameDb)
	sbConfigs, err := sbConfigRepo.List(ctx)
	if err != nil {
		log.Fatal("load schedule boss configs", zap.Error(err))
	}
	appsb.PlaceBosses(sbConfigs, gameDataManager)
	sbCache := appsb.NewConfigCache(sbConfigs)
	sbPayloads := infrasb.NewPayloadBuilder(gameDataManager)
	sbService := appsb.New(sbStateRepo, sbCache, rtmpServer.GetSceneManager(), sbPayloads, log)
	sbService.SetSwitch(configStore.ScheduleBossEnabled)
	gatewayLines := configStore.GatewayLines()
	sbChannelIDs := make([]int, 0, len(gatewayLines))
	for _, line := range gatewayLines {
		sbChannelIDs = append(sbChannelIDs, line.ID)
	}
	if err := appsb.Bootstrap(ctx, sbStateRepo, sbConfigs, sbChannelIDs, time.Now); err != nil {
		log.Fatal("schedule boss bootstrap", zap.Error(err))
	}
	combatService.SetScheduleBossService(sbService)
	sbSched := appsb.NewScheduler(sbService, sbStateRepo, log).WithInterval(configStore.ScheduleBossTick).WithChannels(sbChannelIDs)
	sbSched.Start(ctx)
	defer sbSched.Stop()

	bossLootRepo := postgres.NewBossLootConfigRepository(gameDb)
	bossLootService := appbossloot.NewService(bossLootRepo, bossLootRepo, log)
	if err := bossLootService.Load(ctx); err != nil {
		log.Warn("Failed to load boss loot config", zap.Error(err))
	}
	followDataTables(configStore, gameDataManager, bossLootService, openRewardTables(ctx, postgres.NewRewardTableRepository(gameDb), log))
	combatService.SetBossLootService(bossLootService)
	bossDailyService.SetBossLootResolver(bossLootService)

	var groupHandler *grouphandler.Handler
	var mwService *appmagicweapon.Service
	var tradeHandler *tradehandler.Handler
	battleReturn := newBattleReturn(combatService, battleService, rtmpServer, log)
	rtmpServer.SetCharacterLeavingHandler(func(ctx context.Context, conn *rtmp.Connection, charID int64) {
		if tradeHandler != nil {
			tradeHandler.LeaveTrade(ctx, charID)
		}
		authhandler.RecordSignOut(ctx, charService, conn, charID, log)
	})
	rtmpServer.SetCharacterDisconnectHandler(func(ctx context.Context, conn *rtmp.Connection, charID int64) {
		battleID, err := battleReturn.left(ctx, conn, charID)
		if err != nil {
			log.Warn("Failed to clean up combat state on disconnect",
				zap.Int64("character_id", charID),
				zap.Error(err))
			return
		}
		if battleID != "" {
			battleService.ClearBattleDeadlines(battleID)
		}
		if presenceStore != nil {
			if err := presenceStore.Delete(ctx, charID); err != nil {
				log.Warn("Failed to delete social presence on disconnect",
					zap.Int64("character_id", charID),
					zap.Error(err))
			}
		}
		if groupHandler != nil {
			groupHandler.HandleCharacterDisconnect(ctx, charID)
		}
		if mwService != nil {
			mwService.ClearPending(charID)
		}
	})

	dbLineProvider := rtmp.NewDBLineProvider(configStore, rtmpServer)
	rtmpServer.SetLineListProvider(dbLineProvider)
	log.Info("Configured DB-backed line provider",
		zap.Int("line_count", len(configStore.GatewayLines())))

	configStore.SetGatewayLineStatusHandler(func(line store.GatewayLine, oldStatus, newStatus string) {
		if newStatus != "offline" && newStatus != "maintenance" {
			return
		}
		log.Info("Gateway line went offline, kicking sessions",
			zap.Int("line_id", line.ID),
			zap.String("line_name", line.Name),
			zap.String("old_status", oldStatus),
			zap.String("new_status", newStatus))
		rtmpServer.KickChannel(line.ID, "line "+newStatus)
	})

	configStore.SetMaintenanceModeHandler(func(oldEnabled, newEnabled bool) {
		if !newEnabled {
			return
		}
		log.Info("Maintenance mode enabled, kicking all sessions",
			zap.Bool("old_enabled", oldEnabled),
			zap.Bool("new_enabled", newEnabled))
		rtmpServer.KickAll("server entering maintenance")
	})

	authHandler := authhandler.NewHandler(authService, charService, itemService, petService, questService, skillService, accountRepo, log)
	authHandler.SetSceneManager(rtmpServer.GetSceneManager())
	authHandler.SetDeletionStates(activityStates)
	authHandler.SetGuideList(gameDataManager.GuideIDs)
	authHandler.SetRTMPServer(rtmpServer)
	authHandler.SetPresenceStore(presenceStore)
	authHandler.SetPlayerCache(&playerCacheLoaderAdapter{cache: playerCache})
	authHandler.SetMagicEstateService(magicEstateService)
	authHandler.SetInterfaceSettingsRepository(characterInterfaceSettingsRepo)
	authHandler.SetStartedActivityListProvider(startedActivityService)
	authHandler.SetLoginStateProvider(statFeatureService)
	authHandler.SetLoginEventEmitter(eventBus)
	authHandler.SetAchievementSnapshotProvider(achievementService)
	authHandler.SetPremiumService(premiumService)
	authHandler.SetBuffService(buffService)
	shapes := buffhandler.NewShapes(rtmpServer, characterRepo, itemService, log)
	authHandler.SetShapes(shapes)
	authHandler.SetLineListProvider(dbLineProvider)
	authHandler.SetConfigStore(configStore)
	vault, err := identity.NewVault(cfg.AccountHTTP.IdentityKey)
	if err != nil {
		log.Fatal("GAME_IDENTITY_KEY is missing or wrong; make game up writes one", zap.Error(err))
	}
	playTime := newPlayTime(accountRepo, vault, rtmpServer, configStore, log)
	authHandler.SetPlayTime(playTime)
	go playTime.Run(ctx)
	authService.SetLoginGuard(appauth.NewLoginGuard(expiringStore, configStore.LoginLockout))
	combatService.SetRewardMultipliers(configStore)
	dispatcher.SetGate(featureGate(configStore.FeatureEnabled, gatedMethods))
	go playerLogs.RunCleanup(ctx, configStore.AuditRetentionDays)
	snapshotStore := postgres.NewSnapshotRepository(gameDb)
	snapshots := appsnapshot.NewService(snapshotStore, playerCache, configStore.SnapshotDays, log)
	playerCache.SetBeforeLoad(snapshots.BeforeSignIn)
	go snapshots.Run(ctx)
	authHandler.SetSocialService(socialService)
	authHandler.SetMentors(mentors)
	authHandler.RegisterHandlers(dispatcher)

	questNotify := questhandler.NewQuestNotifyHelper(questService, gameDataManager, log)

	sceneHandler := scenehandler.NewHandler(charService, sceneService, rtmpServer.GetSceneManager(), log)
	sceneHandler.SetRTMPServer(rtmpServer)
	sceneHandler.SetPresenceStore(presenceStore)
	sceneHandler.SetItemService(itemService)
	sceneHandler.SetPetService(petService)
	sceneHandler.SetLineListProvider(dbLineProvider)
	sceneHandler.SetChainForgetter(combatService)
	sceneHandler.SetQuestService(questService)
	sceneHandler.SetFarmService(farmService)
	sceneHandler.SetGameDataManager(gameDataManager)
	sceneHandler.SetQuestNotifyHelper(questNotify)
	sceneHandler.SetScheduleBossService(sbService)
	sceneHandler.RegisterHandlers(dispatcher)

	itemHandler := itemhandler.NewHandler(itemService, sceneService, charService, rtmpServer.GetSceneManager(), gameDataManager, log)
	itemHandler.SetAccountRepository(accountRepo)
	itemHandler.SetInterfaceSettingsRepository(characterInterfaceSettingsRepo)
	itemHandler.SetPetService(petService)
	itemHandler.SetPetGrowth(statFeatureService)
	itemHandler.SetRTMPServer(rtmpServer)
	itemHandler.SetPresenceStore(presenceStore)
	itemHandler.SetSkillService(skillService)
	itemHandler.SetBuffService(buffService)
	itemHandler.SetShapes(shapes)
	itemHandler.SetQuestService(questService)
	itemHandler.SetIntimacyStore(relationshipRepo)
	itemHandler.RegisterHandlers(dispatcher)

	mwService = appmagicweapon.NewService(itemService, itemRepo, characterRepo, gameDataManager, log)
	mwSkillGranter := appmagicweapon.NewSkillGranter(skillService, gameDataManager, log)
	mwService.SetSkillGranter(mwSkillGranter)
	mwHandler := magicweaponhandler.NewHandler(mwService, itemService, charService, gameDataManager, log)
	mwHandler.SetSkillService(skillService)
	mwHandler.SetAccountRepository(accountRepo)
	mwHandler.RegisterHandlers(dispatcher)
	itemHandler.SetMWSkillGranter(mwSkillGranter)
	itemHandler.SetMWSkillUpdatePusher(func(ctx context.Context, conn *rtmp.Connection, charID int64) {
		if conn == nil {
			return
		}
		skills, err := skillService.GetSkillsForCallback(ctx, charID)
		if err != nil {
			skills = []map[string]interface{}{}
		}
		_ = conn.SendCallback("onMWeaponSkillUpdate", skills, true)
	})

	farmRPCHandler := farmhandler.NewHandler(farmService, magicEstateService, itemService, charService, log)
	farmRPCHandler.RegisterHandlers(dispatcher)

	pkHandler := pkhandler.NewHandler(pkService, rtmpServer, log)
	pkHandler.SetInterfaceSettingsRepository(characterInterfaceSettingsRepo)
	pkHandler.SetCombatService(combatService)
	pkHandler.SetCharacterService(charService)
	pkHandler.SetBattleService(battleService)
	pkHandler.SetMaps(gameDataManager)
	pkHandler.RegisterHandlers(dispatcher)

	petHandler := pethandler.NewHandler(petService, accountRepo, log)
	petHandler.SetSceneManager(rtmpServer.GetSceneManager())
	petHandler.SetGameDataManager(gameDataManager)
	petHandler.RegisterHandlers(dispatcher)

	buffHandler := buffhandler.NewHandler(buffService, characterRepo, itemService, shapes, log)
	buffHandler.RegisterHandlers(dispatcher)

	titleHandler := titlehandler.NewHandler(titleService, charService, rtmpServer.GetSceneManager(), log)
	titleHandler.SetStats(itemService)
	titleHandler.RegisterHandlers(dispatcher)

	achievementHandler := achievementhandler.NewHandler(achievementService, titleService, gameDataManager, log)
	achievementHandler.SetItemService(itemService)
	achievementHandler.SetCharacterService(charService)
	achievementHandler.RegisterHandlers(dispatcher)

	dressService := appdress.NewService(characterRepo, gameDataManager, log)
	itemService.AddCharacterBonusProvider(dressService)
	dressHandler := dresshandler.NewHandler(dressService, charService, itemService, rtmpServer.GetSceneManager(), log)
	decoHoleService := appdress.NewDecoHoleService(statFeatureRepo, characterRepo, gameDataManager, log)
	decoHoleService.SetBuffs(buffService)
	dressHandler.SetDecoHoleService(decoHoleService)
	itemService.AddCharacterBonusProvider(decoHoleService)
	authHandler.SetDecoHoleService(decoHoleService)
	dressHandler.RegisterHandlers(dispatcher)

	groupRepo := memory.NewGroupRepository()
	groupService := appgroup.NewService(groupRepo)
	groupHandler = grouphandler.NewHandler(log, groupService)
	groupHandler.SetCharService(charService)
	groupHandler.SetItemService(itemService)
	groupHandler.SetSceneService(sceneService)
	groupHandler.SetSceneManager(rtmpServer.GetSceneManager())
	groupHandler.SetPetService(petService)
	groupHandler.SetRTMPServer(rtmpServer)
	groupHandler.RegisterHandlers(dispatcher)
	itemHandler.SetGroupService(groupService)
	itemHandler.SetGroupStateRefresher(groupHandler.BroadcastGroupJoinedByID)
	itemHandler.SetGroupPersonalLeaveHandler(groupHandler.LeaveGroupForPersonalTransport)

	combatHandler := combathandler.NewHandler(combatService, sceneService, charService, battleService, questService, rtmpServer.GetSceneManager(), accountRepo, log)
	combatHandler.SetGameDataManager(gameDataManager)
	battleService.SetDepartedSender(combatHandler)
	combatHandler.SetGroupService(groupService)
	combatHandler.SetRTMPServer(rtmpServer)
	combatHandler.SetQuestNotifyHelper(questNotify)
	combatHandler.SetSkillService(skillService)
	combatHandler.SetItemService(itemService)
	combatHandler.SetPetService(petService)
	combatHandler.SetEncounterBooks(buffService)
	combatHandler.RegisterHandlers(dispatcher)

	npcHandler := npchandler.NewHandler(sceneService, charService, questService, rtmpServer.GetSceneManager(), accountRepo, log)
	npcHandler.SetGameDataManager(gameDataManager)
	npcHandler.SetCombatService(combatService)
	npcHandler.SetMapBosses(combatHandler)
	npcHandler.SetGroupService(groupService)
	npcHandler.SetItemService(itemService)
	npcHandler.SetPetService(petService)
	npcHandler.SetFarmService(farmService)
	npcHandler.SetOreLevelWeights(configStore.ManorLevelWeights)
	npcHandler.SetSkillService(skillService)
	npcHandler.SetRTMPServer(rtmpServer)
	npcHandler.SetPresenceStore(presenceStore)
	npcHandler.SetGroupStateRefresher(groupHandler.BroadcastGroupJoinedByID)
	npcHandler.RegisterHandlers(dispatcher)

	sceneHandler.SetGroupService(groupService)
	sceneHandler.SetGroupStateRefresher(groupHandler.BroadcastGroupJoinedByID)
	combatHandler.SetFightOver(sceneHandler.FightOver)
	sceneHandler.SetGroupLeaver(groupHandler.LeaveGroupForChannelChange)

	// Guild service
	guildRepo := postgres.NewGuildRepository(gameDb)
	guildService := appguild.NewService(guildRepo, charService, log)
	rtmpServer.GetSceneManager().LimitCrowds(cfg.RTMP.MaxVisiblePlayers, scenehandler.NewCrowdPlayers(sceneHandler, relationshipRepo, guildService))
	go rtmpServer.GetSceneManager().WatchCrowds(ctx)
	skillService.SetGuildSkillSource(guildRepo)
	guildService.SetQuestService(questService)
	questService.SetGuildMembership(guildMembershipAdapter{guildService: guildService})
	authHandler.SetGuildService(guildService)
	npcHandler.SetGuildService(guildService)
	guildHandler := guildhandler.NewHandler(log)
	guildHandler.SetCharacterService(charService)
	guildHandler.SetGuildService(guildService)
	guildHandler.SetItemService(itemService)
	guildHandler.SetRTMPServer(rtmpServer)
	guildHandler.SetGameDataManager(gameDataManager)
	guildHandler.RegisterHandlers(dispatcher)
	npcHandler.SetGuildLand(guildHandler)
	guildHandler.SetFeatures(configStore.FeatureEnabled)

	petArenaHandler := petarenahandler.NewHandler(petArenaService, log)
	petArenaHandler.SetFightCheck(func(battleID string) bool {
		battle, err := combatService.GetBattle(battleID)
		return err == nil && battle != nil && battle.IsActive()
	})
	petArenaHandler.RegisterHandlers(dispatcher)
	wildArenaHandler := petarenahandler.NewWildHandler(wildArenaService, log)
	wildArenaHandler.RegisterWildHandlers(dispatcher)

	questHandler := questhandler.NewHandler(questService, log)
	questHandler.SetCharacterService(charService)
	dungeonRuns := autotask.NewService(activityStates, characterRepo, itemService, log)
	questHandler.SetAutoTaskService(dungeonRuns)
	questService.SetDungeonRuns(dungeonRuns)
	questService.SetAutoLoops(activityStates, groupService.IsInGroup, premiumService.HasRight)
	questHandler.SetEventBus(eventBus)
	questHandler.SetItemService(itemService)
	questHandler.SetPetService(petService)
	questHandler.SetGameDataManager(gameDataManager)
	questHandler.SetQuestNotifyHelper(questNotify)
	questHandler.RegisterHandlers(dispatcher)

	shopService := appshop.NewService()
	shopService.SetCharacterRepository(characterRepo)
	shopService.SetGameDataManager(gameDataManager)
	shopService.SetItemService(itemService)
	shopService.SetVIPShopRepository(postgres.NewVIPShopRepository(gameDb))
	shopService.SetSales(playerCache, postgres.NewSaleRepository(gameDb).SellItem)
	shopService.SetCredit(playerCache, postgres.NewCreditRepository(gameDb))
	shopService.SetLogger(log)
	shopHandler := shophandler.NewHandler(log, shopService)
	shopHandler.SetAccountRepository(accountRepo)
	shopHandler.SetQuestService(questService)
	shopHandler.SetQuestNotifyHelper(questNotify)
	shopHandler.RegisterHandlers(dispatcher)
	itemHandler.SetShopBuyer(shopHandler.BuySystemItemClient)

	runeService := apprune.NewService(statFeatureRepo, log)
	runeService.SetDecoRuneSlotWriter(decoHoleService)
	runeService.SetRuneGameData(runeGameDataAdapter{gd: gameDataManager})
	runeService.SetRuneCharProvider(runeCharProviderAdapter{repo: characterRepo})
	runeRPCHandler := runehandler.NewHandler(runeService, log)
	runeRPCHandler.SetStatSources(itemService, charService, petService)
	itemService.SetRuneGranter(runeService)
	petService.SetRuneBonusProvider(decoHoleService)
	runeRPCHandler.RegisterHandlers(dispatcher)

	stoneSealService := appstoneseal.NewService(statFeatureRepo, characterRepo, itemService, log)
	stoneSealHandler := stonesealhandler.NewHandler(stoneSealService, log)
	stoneSealService.SetGemCheck(func(templateID int) bool {
		template := gameDataManager.GetItem(templateID)
		return template != nil && int(template.Type) == 503 && template.PropType > 0
	})
	stoneSealHandler.SetStatSources(itemService, charService)
	stoneSealHandler.SetItemView(itemService)
	stoneSealHandler.RegisterHandlers(dispatcher)

	prsService := appprs.NewService(statFeatureRepo, characterRepo, gameDataManager, log)
	prsService.SetItemConsumer(itemService)
	prsHandler := prshandler.NewHandler(prsService, log)
	prsHandler.SetPetProvider(petService)
	prsHandler.RegisterHandlers(dispatcher)

	medalService := appmedal.NewService(statFeatureRepo, gameDataManager, log)
	achievementHandler.SetMedals(medalService)
	medalHandler := medalhandler.NewHandler(medalService, log)
	medalService.SetLevelFinder(func(ctx context.Context, charID int64) (int, error) {
		char, err := characterRepo.FindByID(ctx, charID)
		if err != nil {
			return 0, err
		}
		return char.Level, nil
	})
	medalHandler.SetStatSources(itemService, charService, petService)
	medalHandler.RegisterHandlers(dispatcher)
	itemService.SetMedalGranter(medalService)

	praBuffService := appprabuff.NewService(statFeatureRepo, characterRepo, log)
	praBuffHandler := prabuffhandler.NewHandler(praBuffService, log)
	praBuffHandler.SetStatSources(itemService, charService, petService)
	praBuffHandler.RegisterHandlers(dispatcher)

	awakenService := appawaken.NewService(statFeatureRepo, gameDataManager, log)
	awakenService.SetCharacterRepository(characterRepo)
	awakenService.SetItemPort(itemService)
	awakenService.SetProgressionWriter(statFeatureRepo)
	awakenHandler := awakenhandler.NewHandler(awakenService, log)
	awakenHandler.SetStatSources(itemService, charService)
	awakenHandler.RegisterHandlers(dispatcher)
	combatHandler.SetAwakenedTalents(awakenService)

	petTalentService := apppettalent.NewService(statFeatureRepo, characterRepo, itemService, gameDataManager, log)
	petTalentHandler := pettalenthandler.NewHandler(petTalentService, log)
	petTalentHandler.SetPets(petService)
	petTalentHandler.RegisterHandlers(dispatcher)

	petStoneService := apppetstone.NewService(statFeatureRepo, characterRepo, itemService, gameDataManager, log)
	petStoneHandler := petstonehandler.NewHandler(petStoneService, itemService, petService, log)
	petStoneHandler.RegisterHandlers(dispatcher)
	itemService.SetStoneGranters(petStoneService, petTalentService)

	fairyService := appfairy.NewService(statFeatureRepo, characterRepo, itemService, gameDataManager, log)
	fairyService.SetSkillData(gameDataManager)
	itemService.SetFairyGranter(fairyService)
	fairyHandler := fairyhandler.NewHandler(fairyService, log)
	fairyHandler.SetStatSources(itemService, charService)
	fairyHandler.SetSceneBroadcaster(rtmpServer.GetSceneManager())
	fairyHandler.RegisterHandlers(dispatcher)
	authHandler.SetFairyLook(fairyService)
	sceneService.SetFairyLook(fairyService)
	sceneService.SetDecorationLook(decoHoleService)
	combatService.SetRoundBuffProvider(statFeatureService)
	npcHandler.SetFairyService(fairyService)

	mysteryTreasureService := appmystre.NewService(statFeatureRepo, log)
	mysteryTreasureService.SetChipBagProvider(runeService)
	mysteryTreasureService.SetGameData(gameDataManager)
	mysteryTreasureService.SetItemBag(itemService)
	itemService.SetRecipeLearner(mysteryTreasureService)
	authHandler.SetMysteryTreasureService(mysteryTreasureService)
	mysteryTreasureHandler := mysterytreasurehandler.NewHandler(mysteryTreasureService, runeService, log)
	mysteryTreasureHandler.SetCharacterService(charService)
	mysteryTreasureHandler.SetStatSources(gameDataManager, itemService)
	mysteryTreasureHandler.RegisterHandlers(dispatcher)

	mysteryExchangeHandler := mysteryexchangehandler.NewHandler(accountRepo, log)
	mysteryExchangeHandler.SetCharacterService(charService)
	mysteryExchangeHandler.SetInventoryService(itemService)
	mysteryExchangeHandler.SetRates(gameDataManager, medalService)
	mysteryExchangeHandler.RegisterHandlers(dispatcher)

	magicCrystalService := appmagiccrystal.NewService(statFeatureRepo, charService, log)
	magicCrystalHandler := magiccrystalhandler.NewHandler(log)
	magicCrystalHandler.SetService(magicCrystalService)
	magicCrystalHandler.SetStatSources(itemService, charService)
	magicCrystalHandler.RegisterHandlers(dispatcher)

	heiyaoshiService := appheiyaoshi.NewService(statFeatureRepo, charService, log)
	heiyaoshiHandler := heiyaoshihandler.NewHandler(heiyaoshiService, log)
	heiyaoshiHandler.SetItemService(itemService)
	heiyaoshiHandler.SetCharacterService(charService)
	heiyaoshiHandler.RegisterHandlers(dispatcher)

	soulProgressionAdapter := appsoultrain.NewProgressionAdapter(statFeatureRepo)
	soulTrainService := appsoultrain.NewService(charService, soulProgressionAdapter, gameDataManager)
	soulTrainHandler := soultrainhandler.NewHandler(log)
	soulTrainHandler.SetService(soulTrainService)
	soulTrainHandler.SetCharacterService(charService)
	soulTrainHandler.SetItemService(itemService)
	soulTrainHandler.RegisterHandlers(dispatcher)

	warSpriteService := appwarsprite.NewService(statFeatureRepo, charService, gameDataManager, log)
	warSpriteHandler := warspritehandler.NewHandler(warSpriteService, log)
	warSpriteHandler.SetItemService(itemService)
	warSpriteHandler.RegisterHandlers(dispatcher)

	monsterHeartService := appmonsterheart.NewService(statFeatureRepo, log)
	monsterHeartService.SetForge(gameDataManager, characterRepo)
	itemService.AddCharacterBonusProvider(monsterHeartService)
	itemHandler.SetMonsterHearts(monsterHeartService)
	monsterHeartHandler := monsterhearthandler.NewHandler(monsterHeartService, log)
	monsterHeartHandler.SetItemService(itemService)
	monsterHeartHandler.SetBag(itemService)
	monsterHeartHandler.SetCharacterService(charService)
	monsterHeartHandler.RegisterHandlers(dispatcher)
	charService.SetWarSpriteInitializer(warSpriteService)

	starService := appstar.NewService(statFeatureRepo, characterRepo, gameDataManager, log)
	starService.SetItemService(itemService)
	starHandler := starhandler.NewHandler(starService, log)
	starHandler.SetItemService(itemService)
	starHandler.RegisterHandlers(dispatcher)
	authHandler.SetStarService(starService)
	authHandler.SetMagicCrystalService(magicCrystalService)
	authHandler.SetStatFeatureService(statFeatureService)
	authHandler.SetTitleService(titleService)

	astrologyService := appastrology.NewService(statFeatureRepo, characterRepo, log)
	astrologyHandler := astrologyhandler.NewHandler(astrologyService, log)
	astrologyHandler.RegisterHandlers(dispatcher)

	starInstanceService := appstarinstance.NewService(characterRepo, statFeatureRepo, starService, log)
	authHandler.SetStarInstanceService(starInstanceService)
	starInstanceHandler := starinstancehandler.NewHandler(starInstanceService, starService, characterRepo, combatHandler, log)
	starInstanceHandler.RegisterHandlers(dispatcher)
	combatHandler.SetStarInstanceService(starInstanceService)
	starInstanceService.SetPrizes(gameDataManager, itemService, medalService)
	starInstanceService.SetAutoRuns(activityStates, groupService.IsInGroup, questService.AutoLoopRunning, combatHandler.PalaceWinPay)
	questHandler.SetPalaceRuns(starInstanceService)

	mountService := appmount.NewService(statFeatureRepo, characterRepo, gameDataManager, log)
	mountService.SetItemService(itemService)
	sceneService.SetRideLook(mountService)
	authHandler.SetMountService(mountService)
	mountHandler := mounthandler.NewHandler(mountService, log)
	mountHandler.SetStatSources(itemService, charService)
	mountHandler.RegisterHandlers(dispatcher)
	mountHandler.SetSceneBroadcaster(rtmpServer.GetSceneManager())
	mountHandler.RegisterRiding(dispatcher, petHandler.BeginMounting, nil)

	lottoService := applotto.NewService(statFeatureRepo, log)
	lottoService.SetItemService(itemService)
	lottoService.SetGameData(gameDataManager)
	lottoService.SetCharRepository(characterRepo)
	authHandler.SetLottoService(lottoService)
	lottoHandler := lottohandler.NewHandler(lottoService, log)
	lottoHandler.RegisterHandlers(dispatcher)

	soulService := appsoul.NewService(statFeatureRepo, characterRepo, gameDataManager, log)
	soulService.SetPetFinder(petRepo)
	authHandler.SetSoulService(soulService)
	petService.SetSoulProvider(soulService)
	soulHandler := soulhandler.NewHandler(soulService, log)
	soulHandler.SetPetDetails(petService)
	soulHandler.RegisterHandlers(dispatcher)

	tradeHandler = tradehandler.NewHandler(tradeService, charService, rtmpServer, log)
	tradeHandler.SetAccountRepository(accountRepo)
	tradeHandler.RegisterHandlers(dispatcher)

	socialHandler := socialhandler.NewHandler(socialService, log)
	socialHandler.SetRTMPServer(rtmpServer)
	socialHandler.SetMentors(mentors, characterRepo)
	socialHandler.RegisterHandlers(dispatcher)

	marriageHandler := marriagehandler.NewHandler(marriageService, log)
	marriageHandler.RegisterHandlers(dispatcher)

	weddingHandler := weddinghandler.NewHandler(appwedding.NewService(marriageStore, marriageRepo, characterRepo), characterRepo, itemService, sceneHandler, rtmpServer, log)
	weddingHandler.RegisterHandlers(dispatcher)
	npcHandler.SetWedding(weddingHandler)
	go weddingHandler.Run(ctx)

	chatHandler := chathandler.NewHandler(charService, itemService, rtmpServer.GetSceneManager(), rtmpServer, gameDataManager, log)
	chatHandler.SetGroupService(groupService)
	chatHandler.SetGuildService(guildService)
	chatHandler.SetSkillService(skillService)
	chatHandler.SetGMCommands(cfg.Server.AllowsGMChatCommands(), gmLog)
	chatHandler.SetChatLog(playerLogs)
	chatHandler.RegisterHandlers(dispatcher)
	moderationRepo := postgres.NewModerationRepository(gameDb)
	moderationService := appmoderation.NewService(moderationRepo, configStore.BannedWords)
	charService.SetNameCheck(moderationService.CheckName)

	explorerMedalService := appexplorermedal.NewService(statFeatureRepo, gameDataManager)

	ppveService := apppet.NewPPVEService(statFeatureRepo, characterRepo, log)
	ppveService.SetGameData(gameDataManager)
	ppveService.SetRankProvider(statFeatureRepo)
	ppveService.SetFights(freshPets{petRepo, petService}, floorMonster(gameDataManager), combatService)
	petArenaService.SetFighterBooster(ppveService)
	wildArenaService.SetFighterBooster(ppveService)

	activityHandler := NewActivityHandler(itemService, log)
	activityHandler.SetPremiumService(premiumService)
	activityHandler.SetExtraExp(configStore.ExtraExpUntil)
	activityHandler.SetOfflineDelegationService(offlineDelegationService)
	activityHandler.SetBossDailyService(bossDailyService)
	activityHandler.SetTrialsService(trials.NewService(activityStates))
	activityHandler.SetBundlePurchases(sendcombine.NewPurchases(activityStates))
	activityHandler.SetMaze(maze.NewService(activityStates, rand.IntN), sceneHandler, petService)
	activityHandler.SetMazeBadges(medalService)
	sceneHandler.SetMazeGates(activityHandler)
	activityHandler.SetMinigames(minigame.NewService(activityStates, rand.IntN), petService)
	activityHandler.SetImprints(imprintBook)
	activityHandler.SetNineBoss(nineboss.NewService(activityStates))
	activityHandler.SetTower(tower.NewService(activityStates), petArenaService)
	npcHandler.SetTower(activityHandler)
	activityHandler.SetCorridor(corridor.NewService(activityStates))
	npcHandler.SetCorridor(activityHandler)
	activityHandler.SetTreasureHunt(
		treasurehunt.NewService(activityStates, gameDataManager.SecretRealmCellKind, rand.IntN),
		scoreboard.NewService(activityStates, activityStates), socialService)
	activityHandler.SetCombatService(combatService)
	activityHandler.SetBattleService(battleService)
	activityHandler.SetCharacterRepository(characterRepo)
	activityHandler.SetStatFeatureRepository(statFeatureRepo)
	activityHandler.SetBuffService(buffService)
	activityHandler.SetShapes(shapes)
	activityHandler.SetGameDataManager(gameDataManager)
	activityHandler.SetExplorerMedalService(explorerMedalService)
	registerAutoRise(dispatcher, autorise.Sources{
		Characters: charService, Bag: itemService, Contracts: statFeatureService, Awakening: awakenService, Circles: praBuffService, Seals: stoneSealService,
		Talents: petTalentService, Fairies: fairyService, Spirits: warSpriteService, Medals: explorerMedalService, Pets: petService, Hearts: monsterHeartService,
	}, log)
	activityHandler.SetRTMPServer(rtmpServer)
	activityHandler.SetStartedActivityService(startedActivityService)
	activityHandler.SetEventBus(eventBus)
	activityHandler.SetPPVEService(ppveService)
	activityHandler.RegisterHandlers(dispatcher)
	sceneHandler.SetActivityHandler(activityHandler)

	dailySigninRepo := postgres.NewDailySigninRepository(gameDb)
	dailySigninRewardRepo := postgres.NewDailySigninRewardRepository(gameDb)
	dailySigninLuckyTierRepo := postgres.NewDailySigninLuckyTierRepository(gameDb)
	dailySigninService := appdailysignin.NewService(dailySigninRepo, dailySigninRewardRepo, dailySigninLuckyTierRepo, characterRepo, itemService, log)
	dailySigninHandler := dailysigninhandler.NewHandler(dailySigninService, log)
	dailySigninHandler.SetCharacterRepository(characterRepo)
	dailySigninHandler.RegisterHandlers(dispatcher)

	dailyActRepo := postgres.NewDailyActRepository(gameDb)
	dailyActAwardRepo := postgres.NewDailyActAwardRepository(gameDb)
	dailyActService := appactivity.NewDailyActService(
		dailyActRepo,
		dailyActAwardRepo,
		itemService,
		gameDataManager,
		log,
	)
	dailyActService.SetBroadcaster(rtmpServer)
	activityHandler.SetDailyActService(dailyActService)
	npcHandler.SetActivityPoints(dailyActService)
	npcHandler.SetDailyDoubles(buffService)
	eventBus.Register(dailyActService)
	activityHandler.StartQuiz(ctx)
	startedActivityService.SetHours(map[int]func(time.Time) bool{
		tripletown.ActivityID: tripletown.Shown,
		gemplaza.ActivityID:   gemplaza.Shown,
		tula.ActivityID:       tula.Shown,
		mirage.ActivityID:     mirage.Shown,
	})
	activityHandler.SetEventTeams(groupService)
	activityHandler.StartTripleTown(ctx, tripletown.NewEvent(), tripletown.NewAwards(activityStates))
	activityHandler.StartGemPlaza(ctx, gemplaza.NewEvent(), gemplaza.NewAwards(activityStates))
	battlefield := tula.NewEvent()
	activityHandler.StartTula(ctx, battlefield, tula.NewAwards(activityStates))
	pkHandler.SetBattlefield(tula.MapID, battlefield, "Chỉ có thể tấn công phe địch khi trận chiến đang diễn ra")
	treasureArena := treasurearena.NewEvent(func() [][2]int {
		if place := gameDataManager.GetMap(treasurearena.MapID); place != nil {
			return mirage.ParseSpots(place.PlBattle)
		}
		return nil
	})
	activityHandler.StartTreasureArena(ctx, treasureArena)
	pkHandler.SetBattlefield(treasurearena.MapID, treasureArena, "Chỉ có thể tấn công người còn trụ lại, sau khi cửa đấu trường đã đóng")
	activityHandler.StartMirage(ctx, mirage.NewEvent(func(mapID int) [][2]int {
		if place := gameDataManager.GetMap(mapID); place != nil {
			return mirage.ParseSpots(place.PlBattle)
		}
		return nil
	}), mirage.NewAwards(activityStates))
	activityHandler.StartDemonHall(ctx, demonhall.NewEvent(func() [][2]int {
		if place := gameDataManager.GetMap(demonhall.MapID); place != nil {
			return mirage.ParseSpots(place.PlBattle)
		}
		return nil
	}))
	battleSpots := func(mapID int) [][2]int {
		if place := gameDataManager.GetMap(mapID); place != nil {
			return mirage.ParseSpots(place.PlBattle)
		}
		return nil
	}
	activityHandler.StartRaid(ctx, outbreak.NewRaid(battleSpots))
	activityHandler.StartWorldBoss(ctx)
	activityHandler.StartHorde(ctx, outbreak.NewHorde(battleSpots), outbreak.NewHordeWins(activityStates))
	activityHandler.StartSpirits(ctx, outbreak.NewSpirits(battleSpots))
	activityHandler.StartArena(ctx, dongxuan.NewEvent(), dongxuan.NewInvaders(battleSpots), dongxuan.NewTickets(activityStates))
	activityHandler.StartGuildBandits(ctx, bandits.NewSiege(), bandits.NewRaid(battleSpots), guildService)
	activityHandler.StartTimedNPCs(ctx, gameDataManager.GetAllNPCs(), battleSpots)
	npcHandler.StartHerbs(ctx, activityHandler.ShowNPC)
	merchantPool := merchants.NewPool(npcplan.Merchants(), func(id int) bool { return npcplan.Open(id, time.Now()) }, npcplan.SetAway, rand.IntN, merchanthandler.Limits)
	go merchantPool.Run(ctx)
	npcHandler.SetMerchants(merchanthandler.NewHandler(merchantPool, characterRepo, itemService, petService, playerCache, postgres.NewMerchantRepository(gameDb), gameDataManager, rtmpServer, log))
	itemService.SetCharmUser(activityHandler)
	itemService.SetMedicineSources(nil, magicEstateService, postgres.NewDailyCountRepository(gameDb))
	activityHandler.SetDungeons(dungeonRuns, questService, questNotify)
	activityHandler.StartPassage(ctx)
	combatHandler.SetEventMonsters(activityHandler)
	npcHandler.SetTeamEvents(activityHandler)
	diary := achievementService.Listen(dailyActService)
	questService.SetDiary(diary)
	questService.SetActivityPoints(dailyActService)
	farmRPCHandler.SetDiary(diary)
	petArenaHandler.SetDiary(diary)
	wildArenaHandler.SetDiary(diary)
	lottoHandler.SetDiary(diary)
	groupHandler.SetDiary(diary)
	dispatcher.SetDaily(func(ctx context.Context, characterID string, task int) {
		if id, err := strconv.ParseInt(characterID, 10, 64); err == nil {
			diary.Record(ctx, id, task)
		}
	})
	dispatcher.SetTally(achievementService)
	for _, counting := range []interface{ SetTally(rtmp.Tally) }{pkHandler, weddingHandler, activityHandler} {
		counting.SetTally(achievementService)
	}
	itemService.SetTally(achievementService)
	combatService.SetTally(achievementService)
	go achievementHandler.Watch(ctx, rtmpServer)
	activityHandler.SetTraining(training.NewService(activityStates, dailyActService))
	eventBus.Register(appactivity.NewLevelUpActivityPusher(startedActivityService, rtmpServer, log))

	gamedataHandler := gamedatahandler.NewHandler(gameDataManager, itemService, log)
	gamedataHandler.SetGuildService(guildService)
	gamedataHandler.SetPets(petService)
	gamedataHandler.RegisterHandlers(dispatcher)

	charHandler := characterhandler.NewHandler(charService, log)
	charHandler.SetAccountRepository(accountRepo)
	charHandler.SetItemService(itemService)
	charHandler.SetEventBus(eventBus)
	charHandler.RegisterHandlers(dispatcher)

	exchangeHandler := exchangehandler.NewHandler(accountRepo, log)
	exchangeHandler.RegisterHandlers(dispatcher)

	mailService := appmail.NewService(postgres.NewMailRepository(gameDb), playerCache, itemService, log)
	mailHandler := mailhandler.NewHandler(mailService, itemService, accountRepo, rtmpServer, log)
	mailHandler.SetPets(petService)
	mailHandler.SetFeatures(configStore.FeatureEnabled)
	mailHandler.RegisterHandlers(dispatcher)
	mailService.SetNotifier(mailHandler)
	mailService.SetSpender(playerCache)
	guildService.SetSpender(playerCache)
	go mailService.Run(ctx)
	go newWatch(watchRepo, rtmpServer, mailService, configStore, log).Run(ctx)
	activityHandler.SetPrizeMail(mailService)
	starInstanceService.SetPrizeMail(mailService)
	supportService := appsupport.NewService(moderationRepo, mailService)
	chatHandler.SetModeration(moderationService, supportService)
	mailHandler.SetModeration(moderationService, supportService)
	giftCodeService := appgiftcode.NewService(postgres.NewGiftCodeRepository(gameDb), expiringStore, itemService, mailService, log)
	giftcodehandler.NewHandler(giftCodeService, log).RegisterHandlers(dispatcher)
	donateService := appdonate.NewService(postgres.NewDonateRepository(gameDb), playerCache, itemService, mailService)
	donatehandler.NewHandler(donateService, itemService, log).RegisterHandlers(dispatcher)

	stubHandler := stubhandler.NewHandler(log)
	stubHandler.RegisterHandlers(dispatcher)

	rankingService := appranking.NewService(postgres.NewRankingRepository(gameDb), log)
	go rankingService.Run(ctx)
	newsRepo := postgres.NewNewsRepository(gameDb)
	startAnnouncements(ctx, newsRepo, rtmpServer, authHandler, log)
	rankingHandler := rankinghandler.NewHandler(rankingService, log)
	rankingHandler.SetRace(activityHandler.MirageRank)
	rankingHandler.RegisterHandlers(dispatcher)

	socialService.SetOnlineChecker(rtmpServer)
	marriageService.SetOnlineChecker(rtmpServer)

	serverErr := make(chan error, 1)
	go func() {
		if err := rtmpServer.Start(); err != nil {
			serverErr <- err
		}
	}()

	adminServer := adminhttp.NewServer(cfg.AdminHTTP, cfg.Server.Environment, log, rtmpServer, playerCache, characterRepo, characterRepo, playerCache, sceneHandler, itemRepo, itemRepo, itemService, petRepo, playerCache, statFeatureRepo, relationshipRepo, startedActivityService)
	adminServer.SetGMLog(gmLog)
	adminServer.SetHealth(startMonitoring(ctx, gameDb, redisClient, centerService, playerCache, rtmpServer, log))
	adminServer.SetAccountTools(accountRepo, rtmpServer, playerLogs)
	adminServer.SetSnapshotTools(snapshotStore, playerCache)
	adminServer.SetMailSender(mailService)
	adminServer.SetRankings(rankingService)
	adminServer.SetStatService(itemService)
	adminServer.SetChatTools(moderationService, supportService)
	adminErr := make(chan error, 1)
	go func() {
		if err := adminServer.Start(); err != nil {
			adminErr <- err
		}
	}()

	accountPages, err := newAccountPages(cfg.AccountHTTP, accountRepo, sessionRepo, authService, expiringStore, rtmpServer, vault, configStore.AgeRating, log)
	if err != nil {
		log.Fatal("Account pages are misconfigured", zap.Error(err))
	}
	accountPages.SetPosts(newsRepo)
	go func() {
		if err := accountPages.Start(); err != nil {
			if !cfg.AccountHTTP.Enabled {
				log.Error("Posts of the web page are not served", zap.Error(err))
				return
			}
			adminErr <- err
		}
	}()
	defer accountPages.Stop()

	browserGateway := newBrowserGateway(cfg, rtmpServer, dispatcher, gameDataManager, newPlayPlayers(charService, itemService, skillService, combatService, battleService, gameDataManager), log)
	if browserGateway != nil {
		browserGateway.SetAgeRating(configStore.AgeRating)
		go func() {
			if err := browserGateway.Start(); err != nil {
				adminErr <- err
			}
		}()
	}

	log.Info("Monolith server started",
		zap.String("rtmp_address", cfg.RTMP.Address()),
		zap.String("admin_http_address", cfg.AdminHTTP.Address()))

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)

	select {
	case <-quit:
		log.Info("Received shutdown signal")
	case err := <-serverErr:
		log.Error("Server error", zap.Error(err))
	case err := <-adminErr:
		log.Error("Admin HTTP server error", zap.Error(err))
	}

	log.Info("Shutting down server...")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	playTime.Count(ctx)
	if browserGateway != nil {
		browserGateway.Stop()
	}
	if err := rtmpServer.Stop(); err != nil {
		log.Error("Error stopping RTMP server", zap.Error(err))
	}

	adminServer.Stop()

	if err := achievementService.FlushAll(ctx); err != nil {
		log.Error("Achievement counts not saved on shutdown", zap.Error(err))
	}
	if err := centerService.Stop(ctx); err != nil {
		log.Error("PLAYER DATA NOT FULLY SAVED ON SHUTDOWN", zap.Error(err))
	}

	if err := authDb.HealthCheck(ctx); err != nil {
		log.Warn("Auth database health check failed on shutdown", zap.Error(err))
	}
	if err := gameDb.HealthCheck(ctx); err != nil {
		log.Warn("Game database health check failed on shutdown", zap.Error(err))
	}

	log.Info("Server stopped")
}

type guildMembershipAdapter struct {
	guildService *appguild.Service
}

func (a guildMembershipAdapter) IsInGuild(ctx context.Context, characterID int64) (bool, error) {
	g, err := a.guildService.GetGuildByMember(ctx, characterID)
	if err != nil {
		return false, err
	}
	return g != nil, nil
}

func (a guildMembershipAdapter) EarnForGuild(ctx context.Context, characterID int64, income domainguild.Income) error {
	return a.guildService.EarnForGuild(ctx, characterID, income)
}

type runeGameDataAdapter struct {
	gd *gamedata.Manager
}

func (a runeGameDataAdapter) GetDecoRune(id int) *apprune.RuneTemplate {
	m := a.gd.GetDecoRune(id)
	if m == nil {
		return nil
	}
	return &apprune.RuneTemplate{
		ID:       int(m.ID),
		Kind:     int(m.Kind),
		NextID:   int(m.NextID),
		Exp:      int(m.Exp),
		UpExp:    int(m.UpExp),
		PropType: int(m.PropType),
		PropNum:  int(m.PropNum),
	}
}

func (a runeGameDataAdapter) GetRuneChipInfo(chipID int) *apprune.RuneChipInfo {
	m := a.gd.GetRuneChip(chipID)
	if m == nil {
		return nil
	}
	return &apprune.RuneChipInfo{
		ChipID: int(m.ID),
		RuneID: int(m.Rid),
		Num:    int(m.Num),
	}
}

type runeCharProviderAdapter struct {
	repo domainchar.Repository
}

func (a runeCharProviderAdapter) GetRuneExp(ctx context.Context, charID int64) (int, error) {
	c, err := a.repo.FindByID(ctx, charID)
	if err != nil {
		return 0, err
	}
	if c == nil {
		return 0, fmt.Errorf("rune exp: character %d not found", charID)
	}
	return c.RuneExp, nil
}

func (a runeCharProviderAdapter) AddRuneExp(ctx context.Context, charID int64, amount int) error {
	c, err := a.repo.FindByID(ctx, charID)
	if err != nil {
		return err
	}
	if c == nil {
		return fmt.Errorf("rune exp: character %d not found", charID)
	}
	if err := c.AddCurrency(domainchar.CurrencyRuneExp, amount); err != nil {
		return err
	}
	return a.repo.Update(ctx, c)
}

func (a runeCharProviderAdapter) DeductRuneExp(ctx context.Context, charID int64, amount int) error {
	c, err := a.repo.FindByID(ctx, charID)
	if err != nil {
		return err
	}
	if c == nil {
		return fmt.Errorf("rune exp: character %d not found", charID)
	}
	if err := c.DeductCurrency(domainchar.CurrencyRuneExp, amount); err != nil {
		return err
	}
	return a.repo.Update(ctx, c)
}

type playerCacheLoaderAdapter struct {
	cache *cache.PlayerCache
}

func NewActivityHandler(itemService *appitem.Service, logger *zap.Logger) *activityhandler.Handler {
	return activityhandler.NewHandler(itemService, logger)
}

func (a *playerCacheLoaderAdapter) LoadPlayer(ctx context.Context, charID int64) error {
	_, err := a.cache.LoadPlayer(ctx, charID)
	return err
}

func (a *playerCacheLoaderAdapter) LoadHotState(ctx context.Context, charID int64) (*cache.HotStateBuffer, error) {
	return a.cache.LoadHotState(ctx, charID)
}

func (a *playerCacheLoaderAdapter) SaveAndEvictHotState(ctx context.Context, charID int64) error {
	return a.cache.SaveAndEvictHotState(ctx, charID)
}
