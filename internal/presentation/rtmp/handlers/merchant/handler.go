// The talk with a secret merchant: greet, rob, buy a pet or buy a book. The first player who gets a prize makes the
// merchant vanish. When nothing could be given, the gold returns and the merchant stays.
package merchant

import (
	"context"
	"errors"
	"fmt"
	"math/rand/v2"
	"strconv"
	"strings"
	"time"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/npcplan"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	choicePrefix = "merchant_"
	greeting     = "Suỵt, nói nhỏ thôi! Ngươi là người đầu tiên tìm thấy ta. Ngươi muốn gì nào?"
	goneText     = "Thương Nhân Thần Bí đã biến mất."
	fullText     = "Túi đồ hoặc chuồng pet đã đầy, hãy dọn chỗ rồi quay lại."
	goldText     = "Bạn không đủ vàng."
	failText     = "Chưa nhận được, hãy thử lại."
	newsText     = "Chúc mừng %s đã nhận được 1 %s ở chỗ Thương Nhân Thần Bí."
)

var errGold = errors.New("not enough gold")

type Pool interface {
	Take(id int, now time.Time) (giveBack func(), taken bool)
}

type Characters interface {
	FindByID(ctx context.Context, id int64) (*character.Character, error)
	Update(ctx context.Context, char *character.Character) error
}

type Bag interface {
	AddItemWithBind(ctx context.Context, charID int64, templateID int, itemType domainitem.ItemType, stackCount int, isBound bool) (*domainitem.Item, error)
	BuildClientItemDTO(it *domainitem.Item) map[string]interface{}
}

type Pets interface {
	ContractPetsWithQuality(ctx context.Context, charID int64, templateIDs []int, quality int) ([]*domainpet.Pet, error)
}

type News interface {
	BroadcastToAll(method string, data interface{})
}

type Handler struct {
	pool       Pool
	characters Characters
	bag        Bag
	pets       Pets
	gameData   *gamedata.Manager
	news       News
	logger     *zap.Logger
}

func NewHandler(pool Pool, characters Characters, bag Bag, pets Pets, gameData *gamedata.Manager, news News, logger *zap.Logger) *Handler {
	return &Handler{pool: pool, characters: characters, bag: bag, pets: pets, gameData: gameData, news: news, logger: logger}
}

func (h *Handler) MeetMerchant(ctx *rtmp.RPCContext, npcID int) (bool, error) {
	npc := h.gameData.GetNPC(npcID)
	if npc == nil || !isMerchant(npcID) {
		return false, nil
	}
	option := func(label, choice string) map[string]interface{} {
		return map[string]interface{}{"label": label, "func": choicePrefix + choice + "_" + strconv.Itoa(npcID)}
	}
	return true, ctx.Connection.SendCallbackSync("onList", npcID, npc.Name, greeting, []map[string]interface{}{
		option("Chào hỏi", "greet"),
		option("Cướp hàng", "rob"),
		option(fmt.Sprintf("Mua pet (%d vàng)", petPrice), "pet"),
		option(fmt.Sprintf("Mua sách kỹ năng pet (%d vàng)", bookPrice), "book"),
	})
}

func (h *Handler) ChooseMerchant(ctx *rtmp.RPCContext, characterID int64, choice string) (bool, error) {
	rest, ours := strings.CutPrefix(choice, choicePrefix)
	if !ours {
		return false, nil
	}
	kind, number, _ := strings.Cut(rest, "_")
	npcID, err := strconv.Atoi(number)
	npc := h.gameData.GetNPC(npcID)
	if err != nil || npc == nil || !isMerchant(npcID) {
		return true, pkgerrors.ErrInvalidArgs
	}
	price, give := h.deal(kind)
	if give == nil {
		return true, pkgerrors.ErrInvalidArgs
	}
	now := time.Now()
	mapID, _ := ctx.Connection.GetSceneInfo()
	if mapID != int(npc.PosMapID) || npcplan.Hidden(npcID, now) {
		return true, h.say(ctx, goneText)
	}
	giveBack, taken := h.pool.Take(npcID, now)
	if !taken {
		return true, h.say(ctx, goneText)
	}
	name, prize, err := h.trade(ctx, characterID, price, give)
	if err != nil {
		giveBack()
		return true, h.say(ctx, h.refusal(err, characterID, npcID, kind))
	}
	h.logger.Info("secret merchant found", zap.Int64("character_id", characterID), zap.Int("npc_id", npcID), zap.String("choice", kind), zap.String("prize", prize), zap.Int("gold", price))
	h.news.BroadcastToAll("onSystemMidMsg", fmt.Sprintf(newsText, name, prize))
	return true, nil
}

func isMerchant(npcID int) bool {
	for _, id := range npcplan.Merchants() {
		if id == npcID {
			return true
		}
	}
	return false
}

func (h *Handler) refusal(err error, characterID int64, npcID int, kind string) string {
	switch {
	case errors.Is(err, errGold):
		return goldText
	case errors.Is(err, pkgerrors.ErrInventoryFull):
		return fullText
	default:
		h.logger.Error("secret merchant gave nothing", zap.Int64("character_id", characterID), zap.Int("npc_id", npcID), zap.String("choice", kind), zap.Error(err))
		return failText
	}
}

type giveFunc func(ctx *rtmp.RPCContext, characterID int64) (string, error)

func (h *Handler) deal(kind string) (int, giveFunc) {
	switch kind {
	case "greet":
		return 0, h.item(supplyChest)
	case "rob":
		return 0, h.item(one(robItems))
	case "pet":
		return petPrice, h.pet
	case "book":
		return bookPrice, h.item(passiveBook)
	default:
		return 0, nil
	}
}

func (h *Handler) trade(ctx *rtmp.RPCContext, characterID int64, price int, give giveFunc) (string, string, error) {
	buyer, err := h.characters.FindByID(ctx.Context, characterID)
	if err != nil {
		return "", "", err
	}
	if buyer == nil {
		return "", "", pkgerrors.ErrNotFound
	}
	if price == 0 {
		prize, err := give(ctx, characterID)
		return buyer.Name, prize, err
	}
	if buyer.Gold < int64(price) {
		return "", "", errGold
	}
	buyer.Gold -= int64(price)
	if err := h.characters.Update(ctx.Context, buyer); err != nil {
		buyer.Gold += int64(price)
		return "", "", err
	}
	prize, err := give(ctx, characterID)
	if err != nil {
		buyer.Gold += int64(price)
		if refundErr := h.characters.Update(ctx.Context, buyer); refundErr != nil {
			h.logger.Error("secret merchant gold not given back", zap.Int64("character_id", characterID), zap.Int("gold", price), zap.Error(refundErr))
		}
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": buyer.Gold})
	return buyer.Name, prize, err
}

func (h *Handler) item(itemID int) giveFunc {
	return func(ctx *rtmp.RPCContext, characterID int64) (string, error) {
		template := h.gameData.GetItem(itemID)
		if template == nil {
			return "", pkgerrors.ErrNotFound
		}
		added, err := h.bag.AddItemWithBind(ctx.Context, characterID, itemID, domainitem.ItemTypeConsumable, 1, true)
		if err != nil {
			return "", err
		}
		view := h.bag.BuildClientItemDTO(added)
		for _, method := range []string{"onAddItem", "onCreateItemInstance", "onAddCharactorSlot"} {
			_ = ctx.Connection.SendCallback(method, view)
		}
		_ = h.say(ctx, "Nhận được "+template.Name)
		return template.Name, nil
	}
}

func (h *Handler) pet(ctx *rtmp.RPCContext, characterID int64) (string, error) {
	pets, err := h.pets.ContractPetsWithQuality(domainpet.FromItem(ctx.Context, true), characterID, []int{one(petKinds)}, petQuality(rand.IntN(oddsOfColour)))
	if err != nil {
		return "", err
	}
	if len(pets) == 0 {
		return "", pkgerrors.ErrSystemError
	}
	_ = ctx.Connection.SendCallback("onAddPet", pets[0].ToDTO())
	_ = h.say(ctx, "Nhận được "+pets[0].Name)
	return pets[0].Name, nil
}

func (h *Handler) say(ctx *rtmp.RPCContext, text string) error {
	return ctx.Connection.SendCallback("onSystemSay", text)
}
