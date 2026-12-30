// Open-sourced by BaoLT

// NPC RTMP handlers.
package npc

import (
	"context"
	"sync"

	appchar "mcgame-server/internal/application/character"
	appcombat "mcgame-server/internal/application/combat"
	appfairy "mcgame-server/internal/application/fairy"
	appfarm "mcgame-server/internal/application/farm"
	appgroup "mcgame-server/internal/application/group"
	appguild "mcgame-server/internal/application/guild"
	appitem "mcgame-server/internal/application/item"
	apppet "mcgame-server/internal/application/pet"
	appquest "mcgame-server/internal/application/quest"
	appscene "mcgame-server/internal/application/scene"
	appskill "mcgame-server/internal/application/skill"
	"mcgame-server/internal/domain/auth"
	domainfarm "mcgame-server/internal/domain/farm"
	"mcgame-server/internal/gamedata"
	redisstore "mcgame-server/internal/infrastructure/persistence/redis"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type Handler struct {
	sceneService        *appscene.Service
	charService         *appchar.Service
	combatService       *appcombat.Service
	questService        *appquest.Service
	farmService         *appfarm.Service
	sceneManager        *rtmp.SceneManager
	rtmpServer          *rtmp.Server
	presenceStore       *redisstore.SocialPresenceStore
	gameData            *gamedata.Manager
	guildLand           GuildLand
	guildService        *appguild.Service
	groupService        *appgroup.Service
	itemService         *appitem.Service
	petService          *apppet.Service
	skillService        *appskill.Service
	fairyService        *appfairy.Service
	accountRepo         auth.AccountRepository
	farmHarvestMu       sync.Mutex
	farmHarvests        map[uint32]*farmHarvestTask
	gatherTaskMu        sync.Mutex
	gatherTasks         map[uint32]*gatherTask
	productTaskMu       sync.Mutex
	productTasks        map[uint32]*productTask
	productPool         *productPool
	oreLevelWeights     func() domainfarm.LevelWeights
	herbs               *herbPatches
	groupStateRefresher func(ctx context.Context, groupID int64)
	tower               Tower
	corridor            Corridor
	wedding             Wedding
	teamEvents          TeamEvents
	merchants           Merchants
	mapBosses           MapBosses
	activityPoints      ActivityPoints
	dailyDoubles        DailyDoubles
	logger              *zap.Logger
}

type Merchants interface {
	MeetMerchant(ctx *rtmp.RPCContext, npcID int) (bool, error)
	ChooseMerchant(ctx *rtmp.RPCContext, characterID int64, choice string) (bool, error)
}

func (h *Handler) SetMerchants(merchants Merchants) {
	h.merchants = merchants
}

type MapBosses interface {
	FightMapBoss(ctx *rtmp.RPCContext, characterID int64, npcID int) (bool, error)
}

func (h *Handler) SetMapBosses(bosses MapBosses) {
	h.mapBosses = bosses
}

func NewHandler(sceneService *appscene.Service, charService *appchar.Service, questService *appquest.Service, sceneManager *rtmp.SceneManager, accountRepo auth.AccountRepository, logger *zap.Logger) *Handler {
	return &Handler{
		sceneService: sceneService,
		charService:  charService,
		questService: questService,
		sceneManager: sceneManager,
		accountRepo:  accountRepo,
		farmHarvests: make(map[uint32]*farmHarvestTask),
		gatherTasks:  make(map[uint32]*gatherTask),
		productTasks: make(map[uint32]*productTask),
		productPool:  newProductPool(),
		logger:       logger,
	}
}

func (h *Handler) SetGameDataManager(manager *gamedata.Manager) {
	h.gameData = manager
}

func (h *Handler) SetCombatService(combatService *appcombat.Service) {
	h.combatService = combatService
}

func (h *Handler) SetGroupService(groupService *appgroup.Service) {
	h.groupService = groupService
}

func (h *Handler) SetGroupStateRefresher(fn func(ctx context.Context, groupID int64)) {
	h.groupStateRefresher = fn
}

func (h *Handler) SetGuildService(guildService *appguild.Service) {
	h.guildService = guildService
}

func (h *Handler) SetItemService(itemService *appitem.Service) {
	h.itemService = itemService
}

func (h *Handler) SetPetService(petService *apppet.Service) {
	h.petService = petService
}

func (h *Handler) SetSkillService(skillService *appskill.Service) {
	h.skillService = skillService
}

func (h *Handler) SetFarmService(farmService *appfarm.Service) {
	h.farmService = farmService
}

func (h *Handler) SetFairyService(fairyService *appfairy.Service) {
	h.fairyService = fairyService
}

func (h *Handler) SetRTMPServer(rtmpServer *rtmp.Server) {
	h.rtmpServer = rtmpServer
}

func (h *Handler) SetPresenceStore(store *redisstore.SocialPresenceStore) {
	h.presenceStore = store
}

func (h *Handler) sendSceneResetCallbacks(conn *rtmp.Connection) error {
	if err := conn.SendCallback("onCreateNpcs", map[string]interface{}{}); err != nil {
		return err
	}
	return conn.SendCallback("onCreateBoss", map[string]interface{}{})
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("clickNpc", h.ClickNpc)
	dispatcher.Register("npcScript", h.NpcScript)
	dispatcher.Register("npcFuncClick", h.NpcFuncClick)
	dispatcher.Register("npcFuncOther", h.NpcFuncOther)
	dispatcher.Register("doDoubleHarvest", h.DoDoubleHarvest)
	dispatcher.Register("ripenImmediately", h.RipenImmediately)
	dispatcher.Register("uproot", h.Uproot)
	dispatcher.Register("onProductReady", h.OnProductReady)
	dispatcher.Register("onProductCancel", h.OnProductCancel)
	dispatcher.Register("queryFishPool", h.QueryFishPool)
	dispatcher.Register("queryHerb", h.QueryHerb)
	dispatcher.Register("queryGather", h.QueryGather)
	dispatcher.Register("quitGatheringClinet", h.QuitGatheringClinet)
}
