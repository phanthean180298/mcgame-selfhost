// The talk with a secret merchant: greet, rob, buy a pet or buy a book. The first player who gets a prize makes the
// merchant vanish. The gold and the prize are written in one transaction: when it fails nothing changed and the merchant
// stays. A paid choice carries the price
// the player saw: when the dashboard has changed it since, nothing is sold and the player talks again.
package merchant

import (
	"context"
	"errors"
	"fmt"
	"math/rand/v2"
	"strconv"
	"strings"
	"time"

	"mcgame-server/internal/application/merchants"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/grant"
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
	priceText    = "Giá vừa thay đổi, hãy nói chuyện lại với thương nhân."
	goldText     = "Bạn không đủ vàng."
	failText     = "Chưa nhận được, hãy thử lại."
	newsText     = "Chúc mừng %s đã nhận được 1 %s ở chỗ Thương Nhân Thần Bí."
)

type Pool interface {
	Take(id int, now time.Time) (reference string, giveBack func(), taken bool)
}

type Characters interface {
	FindByID(ctx context.Context, id int64) (*character.Character, error)
}

type Bag interface {
	BuildGrantItems(templateID int, itemType domainitem.ItemType, count int, isBound bool) ([]*domainitem.Item, error)
	OnItemsGranted(ctx context.Context, charID int64, items []*domainitem.Item)
	BuildClientItemDTO(it *domainitem.Item) map[string]interface{}
}

type Pets interface {
	BuildPet(ctx context.Context, charID int64, templateID int, growRate float64) (*domainpet.Pet, error)
}

type Granter interface {
	Grant(ctx context.Context, assets grant.Assets, store grant.StoreFunc) (*grant.Outcome, error)
}

type Store interface {
	FindMerchant(ctx context.Context, find merchants.Find, items []*domainitem.Item, one *domainpet.Pet) error
}

type News interface {
	BroadcastToAll(method string, data interface{})
}

type Handler struct {
	pool       Pool
	characters Characters
	bag        Bag
	pets       Pets
	granter    Granter
	store      Store
	gameData   *gamedata.Manager
	news       News
	logger     *zap.Logger
}

func NewHandler(pool Pool, characters Characters, bag Bag, pets Pets, granter Granter, store Store, gameData *gamedata.Manager, news News, logger *zap.Logger) *Handler {
	return &Handler{pool: pool, characters: characters, bag: bag, pets: pets, granter: granter, store: store, gameData: gameData, news: news, logger: logger}
}

func (h *Handler) MeetMerchant(ctx *rtmp.RPCContext, npcID int) (bool, error) {
	npc := h.gameData.GetNPC(npcID)
	if npc == nil || !isMerchant(npcID) {
		return false, nil
	}
	option := func(label, choice string, price int) map[string]interface{} {
		return map[string]interface{}{"label": label, "func": fmt.Sprintf("%s%s_%d_%d", choicePrefix, choice, npcID, price)}
	}
	petPrice, bookPrice := rules.Row(0).Int("pet_price"), rules.Row(0).Int("book_price")
	return true, ctx.Connection.SendCallbackSync("onList", npcID, npc.Name, greeting, []map[string]interface{}{
		option("Chào hỏi", "greet", 0),
		option("Cướp hàng", "rob", 0),
		option(fmt.Sprintf("Mua pet (%d vàng)", petPrice), "pet", petPrice),
		option(fmt.Sprintf("Mua sách kỹ năng pet (%d vàng)", bookPrice), "book", bookPrice),
	})
}

func (h *Handler) ChooseMerchant(ctx *rtmp.RPCContext, characterID int64, choice string) (bool, error) {
	rest, ours := strings.CutPrefix(choice, choicePrefix)
	if !ours {
		return false, nil
	}
	parts := strings.Split(rest, "_")
	if len(parts) != 3 {
		return true, pkgerrors.ErrInvalidArgs
	}
	kind := parts[0]
	npcID, err := strconv.Atoi(parts[1])
	seenPrice, priceErr := strconv.Atoi(parts[2])
	npc := h.gameData.GetNPC(npcID)
	if err != nil || priceErr != nil || npc == nil || !isMerchant(npcID) {
		return true, pkgerrors.ErrInvalidArgs
	}
	price, itemID, known := deal(kind)
	if !known {
		return true, pkgerrors.ErrInvalidArgs
	}
	if seenPrice != price {
		return true, h.say(ctx, priceText)
	}
	now := time.Now()
	mapID, _ := ctx.Connection.GetSceneInfo()
	if mapID != int(npc.PosMapID) || npcplan.Hidden(npcID, now) {
		return true, h.say(ctx, goneText)
	}
	finder, err := h.characters.FindByID(ctx.Context, characterID)
	if err != nil {
		return true, err
	}
	if finder == nil {
		return true, pkgerrors.ErrNotFound
	}
	reference, giveBack, taken := h.pool.Take(npcID, now)
	if !taken {
		return true, h.say(ctx, goneText)
	}
	prize, err := h.trade(ctx, merchants.Find{Reference: reference, CharacterID: characterID, NPCID: npcID, Choice: kind, Gold: int64(price)}, itemID)
	if err != nil {
		if !errors.Is(err, merchants.ErrFound) {
			giveBack()
		}
		return true, h.say(ctx, h.refusal(err, characterID, npcID, kind))
	}
	h.logger.Info("secret merchant found", zap.Int64("character_id", characterID), zap.Int("npc_id", npcID), zap.String("choice", kind), zap.String("prize", prize), zap.Int("gold", price))
	h.news.BroadcastToAll("onSystemMidMsg", fmt.Sprintf(newsText, finder.Name, prize))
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
	case errors.Is(err, merchants.ErrFound):
		return goneText
	case errors.Is(err, grant.ErrTooPoor):
		return goldText
	case errors.Is(err, grant.ErrBagFull), errors.Is(err, grant.ErrPetsFull):
		return fullText
	default:
		h.logger.Error("secret merchant gave nothing", zap.Int64("character_id", characterID), zap.Int("npc_id", npcID), zap.String("choice", kind), zap.Error(err))
		return failText
	}
}

func deal(kind string) (price int, itemID int, known bool) {
	switch kind {
	case "greet":
		return 0, fixedItems.Row(0).Int("item"), true
	case "rob":
		return 0, drawID(robItems.Rows(), "item"), true
	case "pet":
		return rules.Row(0).Int("pet_price"), 0, true
	case "book":
		return rules.Row(0).Int("book_price"), fixedItems.Row(1).Int("item"), true
	default:
		return 0, 0, false
	}
}

func (h *Handler) prize(ctx context.Context, find merchants.Find, itemID int) (grant.Assets, string, error) {
	assets := grant.Assets{CharacterID: find.CharacterID, CostGold: find.Gold}
	if find.Choice == "pet" {
		kind, growth := drawID(petKinds.Rows(), "pet"), drawGrowth()
		if kind == 0 || growth == 0 {
			return assets, "", errors.New("the tables of the merchant hold no pet to give")
		}
		one, err := h.pets.BuildPet(domainpet.FromItem(ctx, true), find.CharacterID, kind, growth)
		if err != nil {
			return assets, "", err
		}
		assets.Pet = one
		return assets, one.Name, nil
	}
	ids := []int{itemID}
	if extra := drawExtraBook(rand.Float64()); find.Choice == "book" && extra > 0 {
		ids = append(ids, extra)
	}
	names := make([]string, 0, len(ids))
	for _, id := range ids {
		template := h.gameData.GetItem(id)
		if template == nil {
			return assets, "", fmt.Errorf("item %d: %w", id, pkgerrors.ErrNotFound)
		}
		items, err := h.bag.BuildGrantItems(id, domainitem.ItemTypeConsumable, 1, true)
		if err != nil {
			return assets, "", err
		}
		assets.Items, names = append(assets.Items, items...), append(names, template.Name)
	}
	return assets, strings.Join(names, " và 1 "), nil
}

func (h *Handler) trade(ctx *rtmp.RPCContext, find merchants.Find, itemID int) (string, error) {
	assets, name, err := h.prize(ctx.Context, find, itemID)
	if err != nil {
		return "", err
	}
	outcome, err := h.granter.Grant(ctx.Context, assets, func(ctx context.Context, placed []*domainitem.Item) error {
		return h.store.FindMerchant(ctx, find, placed, assets.Pet)
	})
	if err != nil {
		return "", err
	}
	h.bag.OnItemsGranted(ctx.Context, find.CharacterID, outcome.Items)
	if find.Gold > 0 {
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": outcome.Gold})
	}
	for _, it := range outcome.Items {
		view := h.bag.BuildClientItemDTO(it)
		for _, method := range []string{"onAddItem", "onCreateItemInstance", "onAddCharactorSlot"} {
			_ = ctx.Connection.SendCallback(method, view)
		}
	}
	if outcome.Pet != nil {
		_ = ctx.Connection.SendCallback("onAddPet", outcome.Pet.ToDTO())
	}
	_ = h.say(ctx, "Nhận được "+name)
	return name, nil
}

func (h *Handler) say(ctx *rtmp.RPCContext, text string) error {
	return ctx.Connection.SendCallback("onSystemSay", text)
}
