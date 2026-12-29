// Gathering with gloves: chests, flowers and other objects of type 24, and ore of type 4
// (product_ore.go). The panel asks once with
// onProductReady; from then on the server answers with onProduct after every wait (the one second
// pause of the panel plus the time of the gloves) until the player stops or the spot is empty. Each
// try costs MP and vigor, takes no durability, and succeeds at the rate of the gloves.
// productInit names the seconds and the level of every tool, since the admin page can change them.
// Quest items go to the quest bag, where the quest counts them, the same as items dropped in battle.
package npc

import (
	"math/rand/v2"
	"strconv"
	"strings"
	"time"

	"mcgame-server/internal/domain/eventplan"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	farmhandler "mcgame-server/internal/presentation/rtmp/handlers/farm"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	gloveEquipType    = 1200
	productMPCost     = 30
	productVigorCost  = 1
	productPause      = time.Second
	itemTemplateTable = 29
	questItemType     = 508
	eventProductIcon  = 1

	productFailed  = "f"
	productLimit   = "e"
	productTooFar  = "ed"
	productNoGlove = "eg"
	productNoMP    = "em"
	productBagFull = "eb"
	productNoVigor = "ea"

	charStateIdle      = 1
	charStateGathering = 13
)

type productTask struct {
	characterID int64
	npc         *models.NpcTemplate
	mapID       int
	cancel      chan struct{}
}

type gloveUse struct {
	item     *domainitem.Item
	template *models.EquiptTemplateTemplate
}

func isProductNPC(npc *models.NpcTemplate) bool {
	return npc != nil && (int(npc.Type) == 24 || oreItem(npc) > 0)
}

func (h *Handler) tryHandleProductNPCClick(ctx *rtmp.RPCContext, characterID int64, npcID int) (bool, error) {
	if h.gameData == nil || h.charService == nil {
		return false, nil
	}
	npc := h.gameData.GetNPC(npcID)
	if !isProductNPC(npc) {
		return false, nil
	}
	if !npc.IsActiveAt(time.Now()) {
		return true, ctx.Connection.SendCallback("onSystemSay", eventplan.Fill(eventplan.Mushrooms, mushroomClosed))
	}
	payload := map[string]interface{}{"nid": npc.GetID(), "iid": strconv.Itoa(h.productIcon(npc)), "tools": h.productTools()}
	return true, ctx.Connection.SendCallback("productInit", payload)
}

func (h *Handler) productTools() map[string]interface{} {
	tools := map[string]interface{}{}
	for _, tool := range h.gameData.EquipmentOfTypes(gloveEquipType, kitEquipType) {
		tools[strconv.FormatInt(tool.ID, 10)] = []interface{}{tool.ProTime, tool.ReqLevel}
	}
	return tools
}

func (h *Handler) OnProductReady(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if h.gameData == nil || h.charService == nil || h.itemService == nil {
		return nil, pkgerrors.ErrSystemError
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	npcID := productNPCArg(args)
	if npcID == 0 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	npc := h.gameData.GetNPC(npcID)
	if !isProductNPC(npc) {
		return productLimit, nil
	}

	mapID, _ := ctx.Connection.GetSceneInfo()
	task := &productTask{characterID: characterID, npc: npc, mapID: mapID, cancel: make(chan struct{})}
	glove, refusal, err := h.checkProduct(ctx, task)
	if err != nil {
		return nil, err
	}
	if refusal != "" {
		return refusal, nil
	}

	h.replaceProductTask(ctx.ConnID, task)
	if err := h.sendCharState(ctx, charStateGathering); err != nil {
		h.finishProductTask(ctx.ConnID, task)
		return nil, err
	}
	go h.runProduct(ctx, task, productWait(glove.template))
	return h.productPool.remaining(npc, time.Now()), nil
}

func (h *Handler) OnProductCancel(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	h.replaceProductTask(ctx.ConnID, nil)
	_ = h.sendCharState(ctx, charStateIdle)
	return map[string]interface{}{"success": true}, nil
}

func (h *Handler) runProduct(ctx *rtmp.RPCContext, task *productTask, wait time.Duration) {
	defer h.finishProductTask(ctx.ConnID, task)
	for {
		timer := time.NewTimer(wait)
		select {
		case <-task.cancel:
			timer.Stop()
			return
		case <-timer.C:
		}
		if err := ctx.Connection.SendCallbackSync("onSetCharState", map[string]interface{}{"cid": ctx.CharacterID, "state": charStateGathering}); err != nil {
			return
		}
		result, next, err := h.productStep(ctx, task)
		if err != nil {
			h.logger.Error("Gathering failed", zap.Int64("character_id", task.characterID), zap.Int("npc_id", task.npc.GetID()), zap.Error(err))
			result, next = productLimit, 0
		}
		if next == 0 {
			_ = h.sendCharState(ctx, charStateIdle)
		}
		if err := ctx.Connection.SendCallback("onProduct", result); err != nil || next == 0 {
			return
		}
		wait = next
	}
}

func (h *Handler) productStep(ctx *rtmp.RPCContext, task *productTask) (interface{}, time.Duration, error) {
	glove, refusal, err := h.checkProduct(ctx, task)
	if err != nil || refusal != "" {
		return refusal, 0, err
	}
	if err := h.payForProduct(ctx, task.characterID, vigorCostOf(task.npc)); err != nil {
		return nil, 0, err
	}
	wait := productWait(glove.template)
	if !gatherSucceeds(glove.template.SuccRate, rand.Float64()*100) {
		return productFailed, wait, nil
	}

	left, ok := h.productPool.take(task.npc, time.Now())
	if !ok {
		return productLimit, 0, nil
	}
	if task.npc.EventName() != "" {
		_ = ctx.Connection.SendCallback("onSystemSay", mushroomPicked)
	} else if err := h.giveProduct(ctx, task.characterID, task.npc); err != nil {
		h.productPool.putBack(task.npc, time.Now())
		return productBagFull, 0, nil
	}
	if left == 0 {
		wait = 0
	}
	return left, wait, nil
}

func (h *Handler) giveProduct(ctx *rtmp.RPCContext, characterID int64, npc *models.NpcTemplate) error {
	if ore := oreItem(npc); ore > 0 {
		return h.giveOre(ctx, characterID, ore)
	}
	itemID := h.productItem(npc)
	template := h.getItemTemplate(itemID)
	if template == nil || int(template.Type) != questItemType {
		return h.giveMaterial(ctx, characterID, itemID, productBindValue(template) > 0)
	}
	added, err := h.itemService.AddItemToSlot(ctx.Context, characterID, itemID, domainitem.ItemTypeQuest, 1, template.BindType > 0, domainitem.SlotTypeQuestBag)
	if err != nil || added == nil {
		return err
	}
	return ctx.Connection.SendCallback("onAddCharactorSlot", h.itemService.BuildClientItemDTO(added))
}

func (h *Handler) checkProduct(ctx *rtmp.RPCContext, task *productTask) (gloveUse, string, error) {
	glove, template, err := h.itemService.WornTool(ctx.Context, task.characterID, gloveEquipType, kitEquipType)
	if err != nil {
		return gloveUse{}, "", err
	}
	use := gloveUse{item: glove, template: template}
	if mapID, _ := ctx.Connection.GetSceneInfo(); mapID != task.mapID || !onMapOf(ctx, task.npc) || ctx.Connection.IsInBattle() {
		return use, productTooFar, nil
	}
	if !task.npc.IsActiveAt(time.Now()) || h.productPool.remaining(task.npc, time.Now()) <= 0 {
		return use, productLimit, nil
	}
	if task.npc.EventName() == "" {
		if h.productItem(task.npc) == 0 {
			return use, productLimit, nil
		}
		if needed, err := h.questStillNeeds(ctx, task.characterID, task.npc); err != nil || !needed {
			return use, productLimit, err
		}
	}
	if glove == nil {
		return use, productNoGlove, nil
	}
	char, err := h.charService.GetByID(ctx.Context, task.characterID)
	if err != nil {
		return use, "", err
	}
	if char == nil {
		return use, "", pkgerrors.ErrUnauthorized
	}
	if char.CurrentMP < productMPCost {
		return use, productNoMP, nil
	}
	if !char.HasVigor(vigorCostOf(task.npc)) {
		return use, productNoVigor, nil
	}
	return use, "", nil
}

func (h *Handler) payForProduct(ctx *rtmp.RPCContext, characterID int64, vigor int) error {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return err
	}
	char.CurrentMP -= productMPCost
	char.SpendVigor(vigor)
	if err := h.charService.Update(ctx.Context, char); err != nil {
		return err
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"currentMp": char.CurrentMP, "vigor": char.Vigor})
	return nil
}

func (h *Handler) questStillNeeds(ctx *rtmp.RPCContext, characterID int64, npc *models.NpcTemplate) (bool, error) {
	questIDs := npcQuestIDs(npc)
	if len(questIDs) == 0 {
		return true, nil
	}
	if h.questService == nil {
		return false, nil
	}
	active, err := h.questService.GetActiveQuests(ctx.Context, characterID)
	if err != nil {
		return false, err
	}
	for _, progress := range active {
		for _, questID := range questIDs {
			if progress != nil && progress.QuestID == questID && !progress.IsComplete() {
				return true, nil
			}
		}
	}
	return false, nil
}

func (h *Handler) productItem(npc *models.NpcTemplate) int {
	if ore := oreItem(npc); ore > 0 {
		return ore
	}
	for _, questID := range npcQuestIDs(npc) {
		if itemID := questProductItem(npc, h.gameData.GetQuestRequire(questID), h.getItemTemplateName); itemID > 0 {
			return itemID
		}
	}
	return namedProducts[npc.GetID()]
}

func (h *Handler) productIcon(npc *models.NpcTemplate) int {
	if npc.EventName() != "" {
		return eventProductIcon
	}
	return h.productItem(npc)
}

func npcQuestIDs(npc *models.NpcTemplate) []int {
	var ids []int
	for _, part := range strings.Split(npc.Qid, "|") {
		if id, err := strconv.Atoi(strings.TrimSpace(part)); err == nil && id > 0 {
			ids = append(ids, id)
		}
	}
	return ids
}

func questProductItem(npc *models.NpcTemplate, needs []*models.QuestRequireTemplate, nameOf func(int) string) int {
	items := make([]int, 0, len(needs))
	for _, need := range needs {
		if need == nil || int(need.Type) != itemTemplateTable || need.ItemID <= 0 {
			continue
		}
		items = append(items, int(need.ItemID))
	}
	if len(items) == 1 {
		return items[0]
	}
	for _, itemID := range items {
		if strings.EqualFold(strings.TrimSpace(nameOf(itemID)), strings.TrimSpace(npc.Name)) {
			return itemID
		}
	}
	return 0
}

func productWait(glove *models.EquiptTemplateTemplate) time.Duration {
	return productPause + time.Duration(glove.ProTime*float64(time.Second))
}

func gatherSucceeds(rate, roll float64) bool {
	return roll < rate
}

func productNPCArg(args []interface{}) int {
	for _, arg := range args {
		if npcID, ok := farmhandler.FindIntInMap(arg, "npcId", "nid"); ok && npcID > 0 {
			return npcID
		}
	}
	return 0
}

func (h *Handler) sendCharState(ctx *rtmp.RPCContext, state int) error {
	return ctx.Connection.SendCallback("onSetCharState", map[string]interface{}{"cid": ctx.CharacterID, "state": state})
}

func (h *Handler) replaceProductTask(connID uint32, task *productTask) {
	h.productTaskMu.Lock()
	defer h.productTaskMu.Unlock()
	if previous := h.productTasks[connID]; previous != nil {
		close(previous.cancel)
	}
	if task == nil {
		delete(h.productTasks, connID)
		return
	}
	h.productTasks[connID] = task
}

func (h *Handler) finishProductTask(connID uint32, task *productTask) {
	h.productTaskMu.Lock()
	defer h.productTaskMu.Unlock()
	if h.productTasks[connID] == task {
		delete(h.productTasks, connID)
	}
}
