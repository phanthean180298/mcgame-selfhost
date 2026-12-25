// Open-sourced by BaoLT

// Package mysteryexchange handles the password-gated Mystery Furnace exchange sinks.
//
// RPC contracts (both require a valid secondary/delete password via MD5):
//   - MysteryExchangeItem  [itemDict, md5pass] -> _result {currency snapshot}
//   - MysteryExchangeScore [scoreDict, md5pass] -> _result {num: newMysteryCrystal}
//
// Security envelope (all enforced before any mutation):
//  1. Password gate: md5pass verified against account.CheckSecondaryPassword; absent/empty/invalid -> generic sentinel.
//  2. Ownership re-validation: items checked against loaded inventory in Go (parameterized repo);
//     scores checked against the balances of the character.
//  3. Input hardening: map keys parsed as int64; md5pass capped at 64 bytes, control bytes rejected;
//     dict size capped at maxExchangeDictSize (256).
//  4. Economic integrity: mysteryCrystal re-read server-side; client balance never trusted.
//  5. SQLi regression: exchange_sqli_test.go covers handler-rejected and pass-through sentinels.
//
// Rates come from data_tbl_recycling (furnace.go).
package mysteryexchange

import (
	"context"
	"sync"

	domainauth "mcgame-server/internal/domain/auth"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

type characterAccessor interface {
	GetByID(ctx context.Context, characterID int64) (*domainchar.Character, error)
	Save(ctx context.Context, char *domainchar.Character) error
}

type inventoryAccessor interface {
	GetInventory(ctx context.Context, charID int64) ([]*domainitem.Item, error)
	ConsumeItemStackByID(ctx context.Context, charID int64, itemID int64, count int) (*domainitem.Item, bool, error)
}

type Handler struct {
	accountRepo domainauth.AccountRepository
	chars       characterAccessor
	inventory   inventoryAccessor
	logger      *zap.Logger
	medals      MedalExpSpender
	templates   RecyclingTable
	itemRates   map[meltKey]int
	scoreRates  map[int64]int
	mu          sync.Mutex
}

func NewHandler(
	accountRepo domainauth.AccountRepository,
	logger *zap.Logger,
) *Handler {
	return &Handler{
		accountRepo: accountRepo,
		logger:      logger,
	}
}

func (h *Handler) SetCharacterService(svc characterAccessor) {
	h.chars = svc
}

func (h *Handler) SetInventoryService(svc inventoryAccessor) {
	h.inventory = svc
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("MysteryExchangeItem", h.answered("MysteryExchangeItem", h.ExchangeItem))
	dispatcher.Register("MysteryExchangeScore", h.answered("MysteryExchangeScore", h.ExchangeScore))
}

func (h *Handler) answered(method string, call rtmp.HandlerFunc) rtmp.HandlerFunc {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		h.mu.Lock()
		defer h.mu.Unlock()
		reply, err := call(ctx, args)
		if err != nil {
			h.refuse(ctx, method, err)
			return nil, nil
		}
		return reply, nil
	}
}

func accountIDFromCtx(ctx *rtmp.RPCContext) (uuid.UUID, bool) {
	if ctx.AccountID == "" {
		return uuid.UUID{}, false
	}
	id, err := uuid.Parse(ctx.AccountID)
	if err != nil {
		return uuid.UUID{}, false
	}
	return id, true
}
