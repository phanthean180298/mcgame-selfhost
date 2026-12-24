// Open-sourced by BaoLT

// What the weekly team events share in the handlers: who is in the team, the way out, and the awards.
package activity

import (
	"context"
	"errors"
	"time"

	"mcgame-server/internal/application/teamevent"
	domainchar "mcgame-server/internal/domain/character"
	domaingroup "mcgame-server/internal/domain/group"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type eventTeams interface {
	GetGroupByMember(ctx context.Context, charID int64) (*domaingroup.Group, error)
}

func (h *Handler) SetEventTeams(teams eventTeams) {
	h.eventTeams = teams
}

func (h *Handler) eventTeam(ctx context.Context, character *domainchar.Character) (leader teamevent.Player, team []int64, err error) {
	leader = teamevent.Player{ID: character.ID, Name: character.Name}
	group, err := h.eventTeams.GetGroupByMember(ctx, character.ID)
	if err != nil && !errors.Is(err, pkgerrors.ErrNotFound) {
		return leader, nil, err
	}
	if group == nil {
		return leader, nil, nil
	}
	for _, member := range group.Members {
		team = append(team, member.CharID)
		if member.CharID == group.LeaderID {
			leader = teamevent.Player{ID: member.CharID, Name: member.Name}
		}
	}
	if leader.Name == "" {
		head, err := h.characterRepo.FindByID(ctx, leader.ID)
		if err != nil {
			return leader, nil, err
		}
		leader.Name = head.Name
	}
	return leader, team, nil
}

func (h *Handler) goToEvent(ctx *rtmp.RPCContext, characterID int64, mapID int) error {
	x, y := h.mazeTravel.SafePoint(mapID)
	return h.mazeTravel.MoveCharacter(ctx, characterID, mapID, x, y)
}

func (h *Handler) leaveEventMap(ctx *rtmp.RPCContext, mapID int) error {
	_, characterID, err := h.characterID(ctx, "leaveEventMap")
	if err != nil {
		return err
	}
	if current, _ := ctx.Connection.GetSceneInfo(); current != mapID || ctx.Connection.IsInBattle() {
		return nil
	}
	return h.goToEvent(ctx, characterID, homeMap)
}

func eventDay() string { return time.Now().In(models.GameTimezone).Format(time.DateOnly) }

func (h *Handler) saveTeamAward(awards *teamevent.Awards, characterID int64, day string, rank, score int) {
	if err := awards.Put(context.Background(), characterID, day, rank, score); err != nil {
		h.logger.Error("team event award not saved", zap.Int64("character_id", characterID), zap.String("day", day), zap.Int("rank", rank), zap.Int("score", score), zap.Error(err))
	}
}

func (h *Handler) takeTeamAward(ctx *rtmp.RPCContext, characterID int64, awards *teamevent.Awards) error {
	day := eventDay()
	for given := 0; ; given++ {
		bag, err := awards.Take(ctx.Context, characterID, day)
		if errors.Is(err, teamevent.ErrNoAward) && given > 0 {
			return nil
		}
		if err != nil {
			return err
		}
		if h.grantGameItem(ctx, characterID, bag, 1) == nil {
			continue
		}
		if err := awards.GiveBack(ctx.Context, characterID, day); err != nil {
			h.logger.Error("team event award lost", zap.Int64("character_id", characterID), zap.Int("item_id", bag), zap.Error(err))
		}
		return nil
	}
}

func (h *Handler) teamAwardMenu(ctx *rtmp.RPCContext, awards *teamevent.Awards) error {
	_, characterID, err := h.characterID(ctx, "teamAwardMenu")
	if err != nil {
		return err
	}
	err = h.takeTeamAward(ctx, characterID, awards)
	if errors.Is(err, teamevent.ErrNoAward) {
		return ctx.Connection.SendCallback("onSystemSay", "Không có phần thưởng để nhận")
	}
	return err
}
