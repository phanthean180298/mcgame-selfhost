// Open-sourced by BaoLT

// First level of guild and training skills, learned from the skill panel. The client passes no
// responder: the panel follows onSkillUpdate and onUPP, and a refusal is told by onSystemSay.
package combat

import (
	"context"
	"errors"
	"strconv"

	appskill "mcgame-server/internal/application/skill"
	domainskill "mcgame-server/internal/domain/skill"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) AddGuildSkill(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if h.skillService == nil {
		return nil, nil
	}
	return h.learnFirst(ctx, args, h.skillService.LearnGuildSkill)
}

func (h *Handler) AddTrainingSkill(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if h.skillService == nil {
		return nil, nil
	}
	return h.learnFirst(ctx, args, h.skillService.LearnTrainingSkill)
}

func (h *Handler) learnFirst(ctx *rtmp.RPCContext, args []interface{}, learn func(context.Context, int64, int) (*domainskill.CharacterSkill, error)) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	skillID, ok := args[0].(float64)
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	if _, err := learn(ctx.Context, characterID, int(skillID)); err != nil {
		h.logger.Warn("Failed to learn skill", zap.Int64("character_id", characterID), zap.Int("skill_id", int(skillID)), zap.Error(err))
		h.saySkillError(ctx, err)
		return nil, nil
	}
	h.sendSkillStateUpdate(ctx, characterID)
	h.pushSkillCost(ctx, characterID)
	return nil, nil
}

func (h *Handler) saySkillError(ctx *rtmp.RPCContext, err error) {
	if ctx.Connection == nil {
		return
	}
	msg := combatLifeSkillErrorMessage(err)
	switch {
	case errors.Is(err, appskill.ErrGuildSkillNotOpened):
		msg = "Bang hội chưa mở cấp kỹ năng này"
	case errors.Is(err, appskill.ErrSkillNotLearned):
		msg = "Chưa học kỹ năng này"
	}
	if msg == "" {
		msg = "Chưa đủ điều kiện học kỹ năng này"
	}
	_ = ctx.Connection.SendCallback("onSystemSay", msg)
}

func (h *Handler) pushSkillCost(ctx *rtmp.RPCContext, characterID int64) {
	char, err := h.skillService.Character(ctx.Context, characterID)
	if err != nil || ctx.Connection == nil {
		return
	}
	if h.itemService != nil {
		rtmputils.SendStatRefreshUPP(ctx, h.itemService, char)
	}
	ctx.Connection.SetExpSkill(char.Experience)
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{
		"expSkill":      char.Experience,
		"money":         char.Money,
		"moneyBind":     char.MoneyBind,
		"guildContrib":  char.GuildContrib,
		"donateContrib": char.DonateContrib,
	})
}
