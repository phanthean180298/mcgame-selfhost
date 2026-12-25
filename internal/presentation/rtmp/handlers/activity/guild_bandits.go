// "Cường đạo bang hội": picks the raided guild, shows the bandits on the guild ground to its members only, pays the
// contribution of a win and takes the guild money when the hour is over.
package activity

import (
	"context"
	"fmt"
	"math/rand/v2"
	"strconv"
	"time"

	"mcgame-server/internal/application/bandits"
	"mcgame-server/internal/application/outbreak"
	"mcgame-server/internal/domain/eventplan"
	domainguild "mcgame-server/internal/domain/guild"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const siegeTick = 5 * time.Second

type siegeGuilds interface {
	ListGuilds(ctx context.Context) ([]*domainguild.Guild, error)
	GetGuildByMember(ctx context.Context, characterID int64) (*domainguild.Guild, error)
	RewardMember(ctx context.Context, guildID, characterID, contribution int64) error
	LoseFunds(ctx context.Context, guildID, amount int64) (int64, error)
}

func (h *Handler) StartGuildBandits(ctx context.Context, siege *bandits.Siege, raid *outbreak.Raid, guilds siegeGuilds) {
	h.siege, h.siegeRaid, h.siegeGuilds = siege, raid, guilds
	h.addRaid(raid, raidRule{sees: h.inRaidedGuild, allow: h.mayFightBandit, won: h.beatBandit})
	go h.runSiege(ctx)
}

func (h *Handler) runSiege(ctx context.Context) {
	ticker := time.NewTicker(siegeTick)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if guildID, calledOff := h.siege.CalledOff(); calledOff {
				h.clearSiege(guildID)
				h.tellSiegeGuild(guildID, "onSystemSay", "Sự kiện Cường Đạo đã dừng, bang hội không bị trừ bạc")
			}
			if guildID, lost := h.siege.Lost(); lost {
				h.loseSiege(ctx, guildID)
			}
			if h.siege.Due() {
				h.beginSiege(ctx)
			}
		}
	}
}

func (h *Handler) beginSiege(ctx context.Context) {
	guilds, err := h.siegeGuilds.ListGuilds(ctx)
	if err != nil {
		h.logger.Error("guild bandits not sent, guilds not read", zap.Error(err))
		return
	}
	ready := []*domainguild.Guild{}
	for _, guild := range guilds {
		if guild != nil && guild.Level >= bandits.GuildLevel {
			ready = append(ready, guild)
		}
	}
	if len(ready) < bandits.MinGuilds {
		return
	}
	target := ready[rand.IntN(len(ready))]
	h.siege.Begin(target.ID)
	raidStage{h, h.siegeRaid}.Appear(h.siegeRaid.Summon(bandits.Bandit, bandits.MapID, bandits.Wins))
	h.logger.Info("guild bandits arrived", zap.Int64("guild_id", target.ID))
	h.tellSiegeGuild(target.ID, "onMidWarSay", "")
	h.tellSiegeGuild(target.ID, "onSystemSay", "Bang hội đang bị Cường Đạo xâm lấn! Trong "+strconv.Itoa(eventplan.Of(eventplan.GuildRaid).Length)+" phút, lập nhóm từ 3 thành viên và đánh đuổi 10 tên ở lãnh địa bang.")
}

func (h *Handler) loseSiege(ctx context.Context, guildID int64) {
	h.clearSiege(guildID)
	lost, err := h.siegeGuilds.LoseFunds(ctx, guildID, bandits.Loss)
	if err != nil {
		h.logger.Error("guild money not taken after the bandits", zap.Int64("guild_id", guildID), zap.Error(err))
		return
	}
	h.tellSiegeGuild(guildID, "onSystemSay", fmt.Sprintf("Không đánh đuổi được Cường Đạo, bang hội mất %d bạc", lost))
}

func (h *Handler) clearSiege(guildID int64) {
	for _, monster := range h.siegeRaid.Clear() {
		for _, id := range h.siegeMembers(guildID) {
			h.tellOnMap([]int64{id}, bandits.MapID, "onNpcOff", monster.ID)
		}
	}
	h.tellSiegeGuild(guildID, "onClearMidWarSay", "")
}

func (h *Handler) guildOf(characterID int64) int64 {
	guild, err := h.siegeGuilds.GetGuildByMember(context.Background(), characterID)
	if err != nil {
		h.logger.Warn("guild of a player not read", zap.Int64("character_id", characterID), zap.Error(err))
		return 0
	}
	if guild == nil {
		return 0
	}
	return guild.ID
}

func (h *Handler) inRaidedGuild(characterID int64) bool {
	raided := h.siege.Guild()
	return raided != 0 && h.guildOf(characterID) == raided
}

func (h *Handler) siegeMembers(guildID int64) []int64 {
	members := []int64{}
	for _, id := range h.raidViewers.online(h.isOnline) {
		if h.guildOf(id) == guildID {
			members = append(members, id)
		}
	}
	return members
}

func (h *Handler) tellSiegeGuild(guildID int64, method string, payload interface{}) {
	for _, id := range h.siegeMembers(guildID) {
		if connection := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(id, 10)); connection != nil {
			_ = connection.SendCallback(method, payload)
		}
	}
}

func (h *Handler) showSiege(connection *rtmp.Connection, characterID int64) {
	if h.siege == nil || connection == nil || h.siege.Guild() == 0 {
		return
	}
	if h.inRaidedGuild(characterID) {
		_ = connection.SendCallback("onMidWarSay", "")
	}
}

func (h *Handler) mayFightBandit(roster []int64, _ outbreak.Monster) error {
	if len(roster) < bandits.MinTeam {
		return bandits.ErrTeam
	}
	for _, id := range roster {
		if !h.inRaidedGuild(id) {
			return bandits.ErrGuild
		}
	}
	return nil
}

func (h *Handler) beatBandit(roster []int64, _ outbreak.Monster) {
	guildID := h.guildOf(roster[0])
	left, counted := h.siege.Won(guildID)
	if !counted {
		return
	}
	for _, id := range roster {
		h.payBandit(guildID, id)
	}
	if left > 0 {
		h.tellSiegeGuild(guildID, "onSystemSay", fmt.Sprintf("Còn %d Cường Đạo trong lãnh địa bang", left))
		return
	}
	h.clearSiege(guildID)
	h.tellSiegeGuild(guildID, "onSystemSay", "Bang hội đã đánh đuổi hết Cường Đạo!")
}

func (h *Handler) payBandit(guildID, id int64) {
	if err := h.siegeGuilds.RewardMember(context.Background(), guildID, id, bandits.Contribution); err != nil {
		h.logger.Error("bandit contribution not given", zap.Int64("character_id", id), zap.Int64("guild_id", guildID), zap.Error(err))
		return
	}
	caller := h.callerOf(id)
	if caller == nil {
		return
	}
	character, err := h.characterRepo.FindByID(caller.Context, id)
	if err != nil {
		h.logger.Warn("new contribution not shown", zap.Int64("character_id", id), zap.Error(err))
		return
	}
	_ = caller.Connection.SendCallback("onUPP", map[string]interface{}{"guildContrib": character.GuildContrib})
	_ = caller.Connection.SendCallback("onSystemSay", fmt.Sprintf("Nhận %d cống hiến bang", bandits.Contribution))
}
