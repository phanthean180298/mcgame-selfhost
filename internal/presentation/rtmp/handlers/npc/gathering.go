// Open-sourced by BaoLT

// Fishing and herb gathering. The item and the skill point come after the wait, never before it, so
// stopping early gives nothing. A rod sets how long a catch takes and how often it works; its time is
// 19 s in the data for the rod the old server answered with 19500 ms, hence the half second on top.
// A pool or herb needs the life skill at its own level.
package npc

import (
	"fmt"
	"math/rand/v2"
	"time"

	appskill "mcgame-server/internal/application/skill"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	farmhandler "mcgame-server/internal/presentation/rtmp/handlers/farm"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	mushroomClosed = "Hái nấm và trái cây mở chủ nhật, thứ 3, thứ 5, thứ 7, 15:00-15:30"
	mushroomPicked = "Hái thành công. Phần thưởng của hoạt động này chưa mở"

	fishingNoRod      = "Cần trang bị Cần Câu mới có thể câu cá"
	fishingMissed     = "Câu cá thất bại"
	fishingClosed     = "Chưa đến giờ câu cá ở đây"
	fishingWrongMap   = "Bạn cách đàn cá quá xa"
	herbGone          = "Thảo dược ở đây đã được hái hết"
	herbClosed        = "Chưa đến thời gian hái loại thảo dược này"
	gatherSkillTooLow = "Cấp độ kỹ năng không đủ"
	vigorTooLow       = "Sức lực không đủ"
	gatherBagFull     = "Không nhận được vật phẩm, vui lòng kiểm tra túi tạm"

	rodEquipType     = 1201
	kitEquipType     = 1202
	fishingVigorCost = 1
	fishingShortest  = 5 * time.Second
	fishingPause     = 500 * time.Millisecond
	herbDelay        = 5 * time.Second

	charStateFishing = 26
	charStateHerb    = 28
)

type gatherTask struct {
	npcID  int
	mapID  int
	cancel chan struct{}
}

func (h *Handler) QueryFishPool(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.queryResourceNPC(args, "Dan ca"), nil
}

func (h *Handler) QueryHerb(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.queryResourceNPC(args, "Thao duoc"), nil
}

func (h *Handler) QueryGather(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.queryResourceNPC(args, "Tai nguyen"), nil
}

func (h *Handler) queryResourceNPC(args []interface{}, fallbackName string) map[string]interface{} {
	npcID, ok := farmhandler.FindFirstIntArg(args)
	if !ok || npcID == 0 {
		return map[string]interface{}{"name": fallbackName, "level": 1, "remain": 1}
	}

	payload := map[string]interface{}{"name": fallbackName, "level": 1, "remain": 1}
	if h.gameData == nil {
		return payload
	}

	npc := h.gameData.GetNPC(npcID)
	if npc == nil {
		return payload
	}
	if npc.Name != "" {
		payload["name"] = npc.Name
	}
	if level := int(npc.Lv); level > 0 {
		payload["level"] = level
	}
	if remain := int(npc.Num); remain > 0 {
		payload["remain"] = remain
	}
	if _, placed := herbMaps[npcID]; placed && h.herbs != nil {
		payload["remain"] = h.herbs.remaining(npcID)
	}

	return payload
}

func (h *Handler) tryHandleFishingNPCClick(ctx *rtmp.RPCContext, characterID int64, npcID int) (bool, error) {
	if h.gameData == nil || h.charService == nil {
		return false, nil
	}

	npc := h.gameData.GetNPC(npcID)
	if npc == nil || int(npc.Type) != 21 {
		return false, nil
	}

	return true, h.startFishing(ctx, characterID, npc)
}

func (h *Handler) tryHandleHerbNPCClick(ctx *rtmp.RPCContext, characterID int64, npcID int) (bool, error) {
	if h.gameData == nil || h.charService == nil {
		return false, nil
	}

	npc := h.gameData.GetNPC(npcID)
	if npc == nil || int(npc.Type) != 23 {
		return false, nil
	}

	return true, h.startHerbGathering(ctx, characterID, npc)
}

func (h *Handler) startHerbGathering(ctx *rtmp.RPCContext, characterID int64, npc *models.NpcTemplate) error {
	if !npc.IsActiveAt(time.Now()) {
		return ctx.Connection.SendCallback("onSystemSay", herbClosed)
	}
	if h.herbs == nil || !onMapOf(ctx, npc) {
		return ctx.Connection.SendCallback("onSystemSay", herbGone)
	}
	if enough, err := h.gatherSkillEnough(ctx, characterID, appskill.HerbSkillType, npc); err != nil {
		return err
	} else if !enough {
		return ctx.Connection.SendCallback("onSystemSay", gatherSkillTooLow)
	}

	return h.startGathering(ctx, npc, charStateHerb, " Đang hái thuốc", herbDelay, func() error {
		if !h.herbs.take(npc) {
			return ctx.Connection.SendCallback("onSystemSay", herbGone)
		}
		char, err := h.charService.GetByID(ctx.Context, characterID)
		if err != nil {
			return err
		}
		if err := h.sendTempBagReward(ctx, characterID, herbRewardTemplateIDForNPC(npc)); err != nil {
			return err
		}
		ctx.Count("herb", int64(herbRewardTemplateIDForNPC(npc)), 1)
		char.HerbDex++
		if err := h.charService.Update(ctx.Context, char); err != nil {
			return err
		}
		return ctx.Connection.SendCallback("onUPP", map[string]interface{}{"herbDex": char.HerbDex})
	})
}

func (h *Handler) startFishing(ctx *rtmp.RPCContext, characterID int64, npc *models.NpcTemplate) error {
	if h.itemService == nil {
		return pkgerrors.ErrSystemError
	}
	if !npc.IsActiveAt(time.Now()) {
		return ctx.Connection.SendCallback("onSystemSay", fishingClosed)
	}
	if !onMapOf(ctx, npc) {
		return ctx.Connection.SendCallback("onSystemSay", fishingWrongMap)
	}
	if enough, err := h.gatherSkillEnough(ctx, characterID, appskill.FishSkillType, npc); err != nil {
		return err
	} else if !enough {
		return ctx.Connection.SendCallback("onSystemSay", gatherSkillTooLow)
	}
	rod, rodTemplate, err := h.itemService.WornTool(ctx.Context, characterID, rodEquipType, kitEquipType)
	if err != nil {
		return err
	}
	if rod == nil {
		return ctx.Connection.SendCallback("onSystemSay", fishingNoRod)
	}

	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return err
	}
	if char == nil {
		return pkgerrors.ErrUnauthorized
	}
	if !char.SpendVigor(fishingVigorCost) {
		return ctx.Connection.SendCallback("onSystemSay", vigorTooLow)
	}
	if err := h.charService.Update(ctx.Context, char); err != nil {
		return err
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"vigor": char.Vigor})

	return h.startGathering(ctx, npc, charStateFishing, " Đang câu cá", fishingDelay(rodTemplate.ProTime), func() error {
		if !gatherSucceeds(rodTemplate.SuccRate, rand.Float64()*100) {
			return ctx.Connection.SendCallback("onSystemSay", fishingMissed)
		}
		char, err := h.charService.GetByID(ctx.Context, characterID)
		if err != nil {
			return err
		}
		if err := h.sendTempBagReward(ctx, characterID, fishingRewardTemplateIDForNPC(npc)); err != nil {
			return err
		}
		ctx.Count("fish", int64(fishingRewardTemplateIDForNPC(npc)), 1)
		char.FishDex++
		if err := h.charService.Update(ctx.Context, char); err != nil {
			return err
		}
		return ctx.Connection.SendCallback("onUPP", map[string]interface{}{"fishDex": char.FishDex})
	})
}

func (h *Handler) gatherSkillEnough(ctx *rtmp.RPCContext, characterID int64, skillType int, npc *models.NpcTemplate) (bool, error) {
	if h.skillService == nil {
		return false, pkgerrors.ErrSystemError
	}
	level, err := h.skillService.GetLifeSkillLevel(ctx.Context, characterID, skillType)
	return level >= max(int(npc.Lv), 1), err
}

func onMapOf(ctx *rtmp.RPCContext, npc *models.NpcTemplate) bool {
	mapID, _ := ctx.Connection.GetSceneInfo()
	return mapID == int(npc.PosMapID)
}

func fishingDelay(rodSeconds float64) time.Duration {
	return max(time.Duration(rodSeconds*float64(time.Second)), fishingShortest) + fishingPause
}

func (h *Handler) startGathering(ctx *rtmp.RPCContext, npc *models.NpcTemplate, state int, hint string, delay time.Duration, reward func() error) error {
	mapID, _ := ctx.Connection.GetSceneInfo()
	task := &gatherTask{npcID: npc.GetID(), mapID: mapID, cancel: make(chan struct{})}
	h.replaceGatherTask(ctx.ConnID, task)

	err := h.sendCharState(ctx, state)
	if err == nil {
		err = ctx.Connection.SendCallback("onGathering", map[string]interface{}{"hint": hint, "delay": int(delay.Milliseconds())})
	}
	if err != nil {
		h.completeGatherTask(ctx.ConnID, task)
		return err
	}

	go func() {
		timer := time.NewTimer(delay)
		defer timer.Stop()
		select {
		case <-task.cancel:
			return
		case <-timer.C:
		}
		if !h.completeGatherTask(ctx.ConnID, task) {
			return
		}
		if err := ctx.Connection.SendCallbackSync("quitGathering", nil); err != nil {
			return
		}
		_ = h.sendCharState(ctx, charStateIdle)
		if now, _ := ctx.Connection.GetSceneInfo(); now != task.mapID {
			return
		}
		if err := reward(); err != nil {
			h.logger.Warn("Gathering reward was not given", zap.String("character_id", ctx.CharacterID), zap.Int("npc_id", task.npcID), zap.Error(err))
			_ = ctx.Connection.SendCallback("onSystemSay", gatherBagFull)
		}
	}()
	return nil
}

func (h *Handler) sendProductTempReward(ctx *rtmp.RPCContext, characterID int64, rewardTemplateID int) error {
	rewardTemplate := h.getItemTemplate(rewardTemplateID)
	rewardName := h.getItemTemplateName(rewardTemplateID)

	slotIndex := 1
	curNum := 1
	slotData := map[string]interface{}{"c": productBindValue(rewardTemplate), "b": productBindValue(rewardTemplate), "t": rewardTemplateID, "n": 1}

	if h.itemService != nil {
		addedItem, err := h.itemService.AddItemToSlot(ctx.Context, characterID, rewardTemplateID, domainitem.ItemTypeMaterial, 1, productBindValue(rewardTemplate) > 0, domainitem.SlotTypeTempBag)
		if err != nil {
			return err
		}
		if addedItem != nil {
			slotIndex = addedItem.SlotIndex + 1
			slotData = map[string]interface{}{"c": productBindValue(rewardTemplate), "b": productBindValue(rewardTemplate), "t": addedItem.TemplateID, "n": addedItem.StackCount}
			curNum = addedItem.StackCount
		}
	}

	effectData := map[string]interface{}{"s": 1, "tt": "6", "i": rewardTemplateID, "c": productBindValue(rewardTemplate), "t": 29, "n": rewardName, "q": productQualityValue(rewardTemplate)}
	return ctx.Connection.SendCallback("onAddTempDirect", effectData, slotIndex, slotData, curNum)
}

func (h *Handler) sendTempBagReward(ctx *rtmp.RPCContext, characterID int64, rewardTemplateID int) error {
	rewardName := h.getItemTemplateName(rewardTemplateID)
	slotIndex := 1
	curNum := 1
	slotData := map[string]interface{}{"c": "0", "b": 0, "t": rewardTemplateID, "n": 1}

	if h.itemService != nil {
		addedItem, err := h.itemService.AddItemToSlot(ctx.Context, characterID, rewardTemplateID, domainitem.ItemTypeMaterial, 1, false, domainitem.SlotTypeTempBag)
		if err != nil {
			return err
		}
		if addedItem != nil {
			slotIndex = addedItem.SlotIndex + 1
			slotData = map[string]interface{}{"c": "0", "b": 0, "t": addedItem.TemplateID, "n": addedItem.StackCount}
			curNum = h.countTempBagItems(ctx, characterID)
		}
	}

	effectData := map[string]interface{}{"s": 1, "tt": "6", "i": rewardTemplateID, "c": "0", "t": 29, "n": rewardName, "q": 0}
	return ctx.Connection.SendCallback("onAddTempDirect", effectData, slotIndex, slotData, curNum)
}

func (h *Handler) countTempBagItems(ctx *rtmp.RPCContext, characterID int64) int {
	if h.itemService == nil {
		return 1
	}
	items, err := h.itemService.GetAllItems(ctx.Context, characterID)
	if err != nil {
		return 1
	}
	count := 0
	for _, item := range items {
		if item != nil && item.SlotType == domainitem.SlotTypeTempBag {
			count++
		}
	}
	if count == 0 {
		return 1
	}
	return count
}

func (h *Handler) getItemTemplateName(templateID int) string {
	if itemTemplate := h.getItemTemplate(templateID); itemTemplate != nil && itemTemplate.Name != "" {
		return itemTemplate.Name
	}
	return fmt.Sprintf("Vat pham %d", templateID)
}

func (h *Handler) getItemTemplate(templateID int) *models.ItemTemplateTemplate {
	if h.gameData != nil {
		if item := h.gameData.GetItem(templateID); item != nil {
			return item
		}
	}
	return nil
}

func productBindValue(itemTemplate *models.ItemTemplateTemplate) int {
	if itemTemplate == nil {
		return 1
	}
	if itemTemplate.BindType > 0 {
		return int(itemTemplate.BindType)
	}
	return 1
}

func productQualityValue(itemTemplate *models.ItemTemplateTemplate) int {
	if itemTemplate == nil {
		return 5
	}
	if itemTemplate.Color > 0 {
		return int(itemTemplate.Color)
	}
	if itemTemplate.ColorCode > 0 {
		return int(itemTemplate.ColorCode)
	}
	return 5
}

func (h *Handler) replaceGatherTask(connID uint32, task *gatherTask) {
	h.gatherTaskMu.Lock()
	defer h.gatherTaskMu.Unlock()
	if previous := h.gatherTasks[connID]; previous != nil {
		close(previous.cancel)
	}
	h.gatherTasks[connID] = task
}

func (h *Handler) completeGatherTask(connID uint32, task *gatherTask) bool {
	h.gatherTaskMu.Lock()
	defer h.gatherTaskMu.Unlock()
	if h.gatherTasks[connID] != task {
		return false
	}
	delete(h.gatherTasks, connID)
	return true
}

func (h *Handler) cancelGatherTask(connID uint32) *gatherTask {
	h.gatherTaskMu.Lock()
	defer h.gatherTaskMu.Unlock()
	task := h.gatherTasks[connID]
	if task == nil {
		return nil
	}
	delete(h.gatherTasks, connID)
	close(task.cancel)
	return task
}
