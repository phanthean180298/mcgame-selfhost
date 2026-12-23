// Open-sourced by BaoLT

// Pet Stone (Tụ Linh Bảo Thạch) RPC handler. All methods reply via the inline
// Responder result, not a CallBack push:
//
//	initPetStonePanel / composePetStone / absorbPetStone / resolvePetStone -> bag Array;
//	petStoneSet / removePetStone -> {bagData, slotId, newId, skillId, equData};
//	getPetStoneByEid -> {<slot>:[stoneTid,0,skillId]} or Number(-1);
//	changePetStoneEnergy -> {sid, skillId, bagData, newSid}.
//
// A refused action sends no result, so the panel keeps what it shows, and the reason is
// pushed as a note. A pet wearing the changed equipment gets its new stats.
package petstone

import (
	"context"
	"strconv"

	apppetstone "mcgame-server/internal/application/petstone"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type ItemRecords interface {
	BuildClientItemDTO(it *domainitem.Item) map[string]interface{}
}

type PetProvider interface {
	GetPetList(ctx context.Context, charID int64) ([]*domainpet.Pet, error)
}

type Handler struct {
	service *apppetstone.Service
	items   ItemRecords
	pets    PetProvider
	logger  *zap.Logger
}

func NewHandler(service *apppetstone.Service, items ItemRecords, pets PetProvider, logger *zap.Logger) *Handler {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Handler{service: service, items: items, pets: pets, logger: logger}
}

func (h *Handler) RegisterHandlers(d *rtmp.RPCDispatcher) {
	d.Register("initPetStonePanel", h.Init)
	d.Register("composePetStone", h.Compose)
	d.Register("absorbPetStone", h.Absorb)
	d.Register("resolvePetStone", h.Resolve)
	d.Register("petStoneSet", h.Set)
	d.Register("removePetStone", h.Remove)
	d.Register("getPetStoneByEid", h.GetByEid)
	d.Register("changePetStoneEnergy", h.ChangeEnergy)
}

func emptyBag() []interface{} {
	return []interface{}{}
}

func (h *Handler) setResp(r *apppetstone.SetResult) map[string]interface{} {
	return map[string]interface{}{
		"bagData": r.BagData,
		"slotId":  r.SlotID,
		"newId":   r.NewID,
		"skillId": r.SkillID,
		"equData": h.items.BuildClientItemDTO(r.Equip),
	}
}

func energyResp(r *apppetstone.EnergyResult) map[string]interface{} {
	return map[string]interface{}{
		"sid":     r.Sid,
		"skillId": r.SkillID,
		"bagData": r.BagData,
		"newSid":  r.NewSid,
	}
}

func charIDFromCtx(ctx *rtmp.RPCContext) (int64, bool) {
	if ctx == nil || ctx.CharacterID == "" {
		return 0, false
	}
	id, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return 0, false
	}
	return id, true
}

func intArg(args []interface{}, idx int) (int, bool) {
	if idx < 0 || idx >= len(args) {
		return 0, false
	}
	switch v := args[idx].(type) {
	case float64:
		return int(v), true
	case int:
		return v, true
	case int64:
		return int(v), true
	case string:
		n, err := strconv.Atoi(v)
		if err != nil {
			return 0, false
		}
		return n, true
	}
	return 0, false
}

func int64Arg(args []interface{}, idx int) (int64, bool) {
	if idx < 0 || idx >= len(args) {
		return 0, false
	}
	switch v := args[idx].(type) {
	case float64:
		return int64(v), true
	case int:
		return int64(v), true
	case int64:
		return v, true
	case string:
		n, err := strconv.ParseInt(v, 10, 64)
		if err != nil {
			return 0, false
		}
		return n, true
	}
	return 0, false
}

func intListArg(args []interface{}, idx int) ([]int, bool) {
	if idx < 0 || idx >= len(args) {
		return nil, false
	}
	list, ok := args[idx].([]interface{})
	if !ok {
		return nil, false
	}
	out := make([]int, 0, len(list))
	for _, raw := range list {
		switch v := raw.(type) {
		case float64:
			out = append(out, int(v))
		case int:
			out = append(out, v)
		case int64:
			out = append(out, int(v))
		case string:
			n, err := strconv.Atoi(v)
			if err != nil {
				return nil, false
			}
			out = append(out, n)
		default:
			return nil, false
		}
	}
	return out, true
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, method string, charID int64, err error) (interface{}, error) {
	h.logger.Warn(method+" refused", zap.Int64("char_id", charID), zap.Error(err))
	_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", err.Error())
	return nil, nil
}

func (h *Handler) pushWallet(ctx *rtmp.RPCContext, charID int64) {
	if wallet := h.service.Wallet(ctx.Context, charID); wallet != nil {
		_ = ctx.Connection.SendCallback("onUPP", wallet)
	}
}

func (h *Handler) refreshWearer(ctx *rtmp.RPCContext, charID, equipID int64) {
	pets, err := h.pets.GetPetList(ctx.Context, charID)
	if err != nil {
		h.logger.Warn("pet stats not refreshed after stone change", zap.Int64("char_id", charID), zap.Error(err))
		return
	}
	for _, pet := range pets {
		if !wears(pet, equipID) {
			continue
		}
		if data, ok := pet.ToDTO()["data"].(map[string]interface{}); ok {
			_ = ctx.Connection.SendCallback("onRefreshPetProp", map[string]interface{}{"id": pet.ID, "s": data["property"]})
		}
		return
	}
}

func wears(pet *domainpet.Pet, equipID int64) bool {
	for slot := 1; slot <= domainpet.TotalPetEquipmentSlots; slot++ {
		if pet.EquipmentItemID(slot) == equipID {
			return true
		}
	}
	return false
}
