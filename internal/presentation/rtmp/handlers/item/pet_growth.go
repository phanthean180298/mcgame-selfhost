// Pet handbook, soul contract, evolution and feather calls. The price is taken before the result is saved.
// An evolved pet needs its handbook entry open, a bound pet and a character of level 120.
package item

import (
	"errors"
	"math/rand/v2"
	"sync"
	"time"

	apppet "mcgame-server/internal/application/pet"
	"mcgame-server/internal/application/statfeature"
	"mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	evolutionMinLevel  = 120
	contractTries      = 10
	featherProtectItem = 3911
	featherByPoints    = 1
	featherByGold      = 100

	noteNoContractStone = "Không đủ Đá Khế Ước."
	noteNoPoints        = "Không đủ Năng Lượng Tự Nhiên"
	noteNoPrayer        = "Bùa Cầu Nguyện không đủ!"
	noteCannotEvolve    = "Pet này không thể tiến hóa."
	noteEvolveLevel     = "Cấp độ không đủ, cần cấp 120 mới có thể tiến hóa pet"
	noteGrowthDone      = "Đã đạt cấp cao nhất, không thể tăng tiếp"
	noteVIPOnly         = "Chức năng dành cho VIP"
)

func (h *Handler) SetPetGrowth(growth *statfeature.Service) {
	h.petGrowth = growth
}

func (h *Handler) registerPetGrowth(dispatcher *rtmp.RPCDispatcher) {
	for name, call := range map[string]rtmp.HandlerFunc{
		"contractPet": func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
			return h.contract(ctx, args, 1, lastArg(args, 1) == true)
		},
		"contractPetTen": func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
			return h.contract(ctx, args, contractTries, lastArg(args, 1) == true)
		},
		"ensureBuyContractPet": func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
			return h.contract(ctx, args, 1, true)
		},
		"activePet":            h.fillHandbook,
		"activePetGold":        h.fillHandbookByGold,
		"toPetEnvolution":      h.evolvePet,
		"toPetFeather":         h.featherPet,
		"toPetFeatherNextStep": h.featherPetByGold,
	} {
		dispatcher.Register(name, locked(&h.growthMu, call))
	}
}

func locked(mu *sync.Mutex, call rtmp.HandlerFunc) rtmp.HandlerFunc {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		mu.Lock()
		defer mu.Unlock()
		return call(ctx, args)
	}
}

func growthRefused(ctx *rtmp.RPCContext, text string) (interface{}, error) {
	return nil, ctx.Connection.SendCallback("onMidNote", text)
}

func (h *Handler) contract(ctx *rtmp.RPCContext, args []interface{}, tries int, auto bool) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 1)
	if err != nil {
		return nil, err
	}
	step, err := h.petGrowth.Contract(ctx.Context, characterID, int(ids[0]))
	if errors.Is(err, statfeature.ErrGrowthDone) {
		return growthRefused(ctx, noteGrowthDone)
	}
	if err != nil {
		return nil, err
	}
	if !auto && tries == 1 {
		carried, err := h.itemService.CountCarriedItemsByTemplateID(ctx.Context, characterID, statfeature.ContractStoneID)
		if err != nil {
			return nil, err
		}
		if missing := step.Stones - carried; missing > 0 {
			return nil, ctx.Connection.SendCallback("onEnsureBuyContract", missing*statfeature.ContractStoneGold)
		}
	}
	done := 0
	for err == nil && done < tries {
		if err = h.payStones(ctx, characterID, statfeature.ContractStoneID, step.Stones, statfeature.ContractStoneGold, noteNoContractStone, auto); err != nil {
			break
		}
		done++
		step, err = h.petGrowth.RaiseContract(step)
	}
	if err != nil && !errors.Is(err, errSpiritPrice) && !errors.Is(err, statfeature.ErrGrowthDone) {
		h.logger.Error("contract stopped early", zap.Int64("character_id", characterID), zap.Int("tries", done), zap.Error(err))
	}
	if done > 0 {
		if err := h.petGrowth.SaveContract(ctx.Context, characterID, step); err != nil {
			h.logger.Error("contract paid but not saved", zap.Int64("character_id", characterID), zap.Int("tries", done), zap.Error(err))
			return nil, err
		}
		h.showStats(ctx, characterID)
		rtmputils.RefreshBattlePet(ctx, h.petService, characterID)
	}
	return map[string]interface{}{"type": ids[0], "newLvl": step.Level, "newExp": step.Exp}, nil
}

func (h *Handler) showStats(ctx *rtmp.RPCContext, characterID int64) {
	if char, err := h.charService.GetByID(ctx.Context, characterID); err == nil && char != nil {
		rtmputils.SendStatRefreshUPP(ctx, h.itemService, char)
	}
}

func handbookArgs(args []interface{}) (int, int, bool) {
	if len(args) < 1 {
		return 0, 0, false
	}
	request, _ := args[0].(map[string]interface{})
	id, okID := parseFlexibleInt64(request["pid"])
	num, okNum := parseFlexibleInt64(request["num"])
	return int(id), int(num), okID && okNum && num > 0
}

func (h *Handler) payPoints(ctx *rtmp.RPCContext, char *character.Character, points int) error {
	if char.NpPoint < points || char.DeductCurrency(character.CurrencyNpPoint, points) != nil {
		_ = ctx.Connection.SendCallback("onMidNote", noteNoPoints)
		return errSpiritPrice
	}
	if err := h.charService.Update(ctx.Context, char); err != nil {
		return err
	}
	return ctx.Connection.SendCallback("onUPP", map[string]interface{}{"npPnt": char.NpPoint})
}

func (h *Handler) fillHandbook(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.fill(ctx, args, false)
}

func (h *Handler) fillHandbookByGold(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.fill(ctx, args, true)
}

func (h *Handler) fill(ctx *rtmp.RPCContext, args []interface{}, byGold bool) (interface{}, error) {
	characterID, _, err := wingCaller(ctx, args, 0)
	if err != nil {
		return nil, err
	}
	id, num, ok := handbookArgs(args)
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	left, err := h.petGrowth.HandbookLeft(ctx.Context, characterID, id)
	if errors.Is(err, statfeature.ErrGrowthDone) {
		return growthRefused(ctx, "Đã kích hoạt")
	}
	if err != nil {
		return nil, err
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	points := min(num, left)
	if byGold {
		if char.CurrentPMLevel(time.Now()) <= 0 {
			return growthRefused(ctx, noteVIPOnly)
		}
		points = left
		err = h.paySpiritGold(ctx, characterID, statfeature.HandbookGold(left))
	} else {
		err = h.payPoints(ctx, char, points)
	}
	if errors.Is(err, errSpiritPrice) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	progress, err := h.petGrowth.FillHandbook(ctx.Context, characterID, id, points)
	if err != nil {
		h.logger.Error("handbook paid but not saved", zap.Int64("character_id", characterID), zap.Int("entry", id), zap.Int("points", points), zap.Error(err))
		return nil, err
	}
	h.showHandbook(ctx, characterID)
	return progress, nil
}

func (h *Handler) showHandbook(ctx *rtmp.RPCContext, characterID int64) {
	if state, err := h.petGrowth.HandbookState(ctx.Context, characterID); err == nil {
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"activePetObject": state})
	}
	rtmputils.RefreshBattlePet(ctx, h.petService, characterID)
}

func (h *Handler) ownPet(ctx *rtmp.RPCContext, args []interface{}) (int64, *domainpet.Pet, error) {
	characterID, ids, err := wingCaller(ctx, args, 1)
	if err != nil {
		return 0, nil, err
	}
	p, err := h.petService.FindOwnedPet(ctx.Context, characterID, ids[0])
	return characterID, p, err
}

func (h *Handler) evolvePet(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, p, err := h.ownPet(ctx, args)
	if err != nil {
		return nil, err
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	if char.Level < evolutionMinLevel {
		return growthRefused(ctx, noteEvolveLevel)
	}
	target := h.petGrowth.EvolutionOf(ctx.Context, characterID, p.TemplateID)
	if target == 0 {
		return growthRefused(ctx, noteCannotEvolve)
	}
	if err := h.petService.Evolve(ctx.Context, p, target); err != nil {
		if errors.Is(err, apppet.ErrCannotEvolve) {
			return growthRefused(ctx, noteCannotEvolve)
		}
		return nil, err
	}
	h.logger.Info("pet evolved", zap.Int64("character_id", characterID), zap.Int64("pet_id", p.ID), zap.Int("template_id", target))
	rtmputils.SendPetProperty(ctx, p)
	return map[string]interface{}{"pid": p.ID, "tid": target, "envo": domainpet.FeatherStage{}.Wire()}, nil
}

func (h *Handler) featherPet(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, p, err := h.ownPet(ctx, args)
	if err != nil {
		return nil, err
	}
	stage, ok := p.Feather()
	if !ok || stage.Last() {
		return growthRefused(ctx, noteGrowthDone)
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	if char.NpPoint < stage.Points() {
		return growthRefused(ctx, noteNoPoints)
	}
	protect := lastArg(args, 1) == true && stage.Protection() > 0
	if protect {
		err = h.payStones(ctx, characterID, featherProtectItem, stage.Protection(), 0, noteNoPrayer, false)
	}
	if err == nil {
		err = h.payPoints(ctx, char, stage.Points())
	}
	if errors.Is(err, errSpiritPrice) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	won := rand.IntN(100) < stage.Odds()
	next := stage.Failed(protect)
	if won {
		next = stage.Next()
	}
	return h.saveFeather(ctx, p, next, featherByPoints, won, protect)
}

func (h *Handler) featherPetByGold(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, p, err := h.ownPet(ctx, args)
	if err != nil {
		return nil, err
	}
	stage, ok := p.Feather()
	if !ok || stage.Last() {
		return growthRefused(ctx, noteGrowthDone)
	}
	if err := h.paySpiritGold(ctx, characterID, stage.Gold()); err != nil {
		return nil, h.spiritFailure(err)
	}
	return h.saveFeather(ctx, p, stage.NextCheckpoint(), featherByGold, true, false)
}

func (h *Handler) saveFeather(ctx *rtmp.RPCContext, p *domainpet.Pet, stage domainpet.FeatherStage, kind int, won, protect bool) (interface{}, error) {
	if err := h.petService.SetFeatherStage(ctx.Context, p, stage); err != nil {
		h.logger.Error("feather paid but not saved", zap.Int64("pet_id", p.ID), zap.Int("round", stage.Round), zap.Int("stage", stage.Stage), zap.Error(err))
		return nil, err
	}
	rtmputils.SendPetProperty(ctx, p)
	return map[string]interface{}{
		"num": kind, "pid": p.ID, "success": won, "round": stage.Round, "stage": stage.Stage, "protect": protect,
	}, nil
}
