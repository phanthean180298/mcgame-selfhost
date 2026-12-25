// Orders against somebody who stands covered are refused when they are given, and the turn stays open for another one.
// The original client never sends them. What the original server answered is unknown, so the note is our own.
package combat

import (
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
)

const noteOutOfReach = "Mục tiêu đứng sau đồng đội, không thể đánh cận chiến tới. Hãy chọn mục tiêu khác."

func (h *Handler) reachableOrders(ctx *rtmp.RPCContext, battle *combatdomain.Battle, orders []*combatdomain.BattleCommand) []*combatdomain.BattleCommand {
	allowed := make([]*combatdomain.BattleCommand, 0, len(orders))
	for _, order := range orders {
		if battle.AllowsOrder(order, h.orderedSkill(order)) {
			allowed = append(allowed, order)
		}
	}
	if len(allowed) < len(orders) && ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onMidNote", noteOutOfReach)
	}
	return allowed
}

func (h *Handler) orderedSkill(order *combatdomain.BattleCommand) *combatdomain.SkillInfo {
	if h.skillAdapter == nil || order.ActionType != combatdomain.ClientActionSkill {
		return nil
	}
	return h.skillAdapter.GetSkillInfo(order.SkillID)
}
