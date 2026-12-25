// What the limit on crowded maps needs to know about players: where they stand, who is their
// group, friend or guild mate, and how they look. Looks and relations are remembered for a short
// time, because on a full map the same player is described to hundreds of others.
package scene

import (
	"context"
	"maps"
	"strconv"
	"sync"
	"time"

	"mcgame-server/internal/domain/guild"
	"mcgame-server/internal/domain/social"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	crowdLookKept     = 20 * time.Second
	crowdRelationKept = time.Minute
	crowdQueryTime    = 5 * time.Second
)

type crowdFriends interface {
	ListByCharacterAll(ctx context.Context, characterID int64) ([]*social.Relationship, error)
}

type crowdGuilds interface {
	GetGuildByMember(ctx context.Context, characterID int64) (*guild.Guild, error)
}

type remembered[T any] struct {
	value T
	until time.Time
}

type CrowdPlayers struct {
	handler *Handler
	friends crowdFriends
	guilds  crowdGuilds
	now     func() time.Time
	mu      sync.Mutex
	looks   map[int64]remembered[map[string]any]
	close   map[int64]remembered[map[int64]struct{}]
	swept   time.Time
}

func NewCrowdPlayers(handler *Handler, friends crowdFriends, guilds crowdGuilds) *CrowdPlayers {
	return &CrowdPlayers{
		handler: handler, friends: friends, guilds: guilds, now: time.Now,
		looks: map[int64]remembered[map[string]any]{},
		close: map[int64]remembered[map[int64]struct{}]{},
	}
}

func (p *CrowdPlayers) CrowdPlace(characterID int64) (int, int, bool) {
	char, err := p.handler.charService.GetByID(context.Background(), characterID)
	if err != nil || char == nil {
		return 0, 0, false
	}
	return char.PosX, char.PosY, true
}

func (p *CrowdPlayers) CrowdPlayer(characterID int64) map[string]any {
	ctx, cancel := context.WithTimeout(context.Background(), crowdQueryTime)
	defer cancel()
	char, err := p.handler.charService.GetByID(ctx, characterID)
	if err != nil || char == nil {
		return nil
	}
	look, known := recall(p, p.looks, characterID)
	if !known {
		look = p.handler.sceneService.GetCharacterForClient(char)
		p.handler.attachShowPetObject(ctx, characterID, look)
		keep(p, p.looks, characterID, look, crowdLookKept)
	}
	player := maps.Clone(look)
	player["posX"], player["posY"] = strconv.Itoa(char.PosX), strconv.Itoa(char.PosY)
	return player
}

func (p *CrowdPlayers) CrowdRelations(characterID int64) rtmp.CrowdRelations {
	ctx, cancel := context.WithTimeout(context.Background(), crowdQueryTime)
	defer cancel()
	relations := rtmp.CrowdRelations{Group: map[int64]struct{}{}}
	if p.handler.groupService != nil {
		if group, err := p.handler.groupService.GetGroupByMember(ctx, characterID); err == nil && group != nil {
			for _, member := range group.Members {
				relations.Group[member.CharID] = struct{}{}
			}
		}
	}
	known := false
	if relations.Close, known = recall(p, p.close, characterID); !known {
		relations.Close = p.friendsAndGuild(ctx, characterID)
		keep(p, p.close, characterID, relations.Close, crowdRelationKept)
	}
	return relations
}

func (p *CrowdPlayers) friendsAndGuild(ctx context.Context, characterID int64) map[int64]struct{} {
	result := map[int64]struct{}{}
	friends, err := p.friends.ListByCharacterAll(ctx, characterID)
	if err != nil {
		p.handler.logger.Warn("Friends not read for the crowd limit", zap.Int64("character_id", characterID), zap.Error(err))
	}
	for _, friend := range friends {
		if friend.Type == social.RelationshipTypeFriend {
			result[friend.OtherID] = struct{}{}
		}
	}
	own, err := p.guilds.GetGuildByMember(ctx, characterID)
	if err != nil {
		p.handler.logger.Warn("Guild not read for the crowd limit", zap.Int64("character_id", characterID), zap.Error(err))
	}
	if own != nil {
		for _, member := range own.Members {
			result[member.CharacterID] = struct{}{}
		}
	}
	return result
}

func recall[T any](p *CrowdPlayers, from map[int64]remembered[T], characterID int64) (T, bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	entry, ok := from[characterID]
	return entry.value, ok && p.now().Before(entry.until)
}

func keep[T any](p *CrowdPlayers, in map[int64]remembered[T], characterID int64, value T, long time.Duration) {
	p.mu.Lock()
	defer p.mu.Unlock()
	now := p.now()
	in[characterID] = remembered[T]{value: value, until: now.Add(long)}
	if now.Sub(p.swept) < crowdRelationKept {
		return
	}
	p.swept = now
	maps.DeleteFunc(p.looks, func(_ int64, e remembered[map[string]any]) bool { return now.After(e.until) })
	maps.DeleteFunc(p.close, func(_ int64, e remembered[map[int64]struct{}]) bool { return now.After(e.until) })
}

func (h *Handler) describeVisible(ctx context.Context, characterID int64, crowded bool) map[string]any {
	if crowded {
		return h.sceneManager.DescribeInCrowd(characterID)
	}
	other, err := h.charService.GetByID(ctx, characterID)
	if err != nil || other == nil {
		h.logger.Warn("Character on the map not listed", zap.Int64("character_id", characterID), zap.Error(err))
		return nil
	}
	data := h.sceneService.GetCharacterForClient(other)
	h.attachShowPetObject(ctx, characterID, data)
	return data
}
