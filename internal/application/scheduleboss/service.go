// Open-sourced by BaoLT

// Schedule Boss application service: kill hook, scene-filter snapshot, config lookup cache.
// The bosses reach the client among the characters of the map, so they come and go with the calls for characters.
package scheduleboss

import (
	"context"
	"time"

	"go.uber.org/zap"

	domain "mcgame-server/internal/domain/scheduleboss"
)

const (
	CallbackBossOn  = "onNpcOn"
	CallbackBossOff = "onNpcOff"
)

type ConfigGetter interface {
	LookupConfig(nid int) (*domain.BossConfig, bool)
}

type SceneBroadcaster interface {
	BroadcastToScene(channelID, mapID int, excludeConnID uint32, callback string, args ...any)
}

type PayloadBuilder interface {
	BuildBossOn(cfg domain.BossConfig) map[string]any
}

type Service struct {
	state    domain.StateRepo
	configs  ConfigGetter
	scene    SceneBroadcaster
	payloads PayloadBuilder
	logger   *zap.Logger
	clock    func() time.Time
	enabled  func() bool
}

func New(state domain.StateRepo, configs ConfigGetter, scene SceneBroadcaster, payloads PayloadBuilder, logger *zap.Logger) *Service {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Service{
		state:    state,
		configs:  configs,
		scene:    scene,
		payloads: payloads,
		logger:   logger,
		clock:    time.Now,
	}
}

func (s *Service) SetSwitch(enabled func() bool) { s.enabled = enabled }

func (s *Service) isOn() bool { return s.enabled == nil || s.enabled() }

func (s *Service) OnBossKilled(ctx context.Context, nid, channelID int, killerID int64) error {
	cfg, ok := s.configs.LookupConfig(nid)
	if !ok || !cfg.Eligible() {
		return nil
	}
	now := s.clock()
	next := now.Add(domain.Respawn)
	changed, err := s.state.MarkKilled(ctx, nid, channelID, killerID, next, now)
	if err != nil {
		return err
	}
	if !changed {
		return nil
	}
	if s.scene != nil {
		s.scene.BroadcastToScene(channelID, cfg.MapID, 0, CallbackBossOff, nid)
	}
	s.logger.Info("schedule boss killed",
		zap.Int("nid", nid),
		zap.Int("channel_id", channelID),
		zap.Int64("killer_id", killerID),
		zap.Time("next_spawn_at", next))
	return nil
}

func (s *Service) IsAlive(ctx context.Context, nid, channelID int) (bool, error) {
	hidden, err := s.HiddenScheduleBosses(ctx, channelID, []int{nid})
	if err != nil {
		return false, err
	}
	_, gone := hidden[nid]
	return !gone, nil
}

func (s *Service) HiddenScheduleBosses(ctx context.Context, channelID int, candidateNIDs []int) (map[int]struct{}, error) {
	hidden := make(map[int]struct{})
	tracked := make(map[int]struct{})
	for _, nid := range candidateNIDs {
		cfg, ok := s.configs.LookupConfig(nid)
		if !ok || !cfg.Eligible() {
			continue
		}
		tracked[nid] = struct{}{}
		hidden[nid] = struct{}{}
	}
	if len(tracked) == 0 || !s.isOn() {
		return hidden, nil
	}
	alive, err := s.state.ListAliveByChannel(ctx, channelID)
	if err != nil {
		return nil, err
	}
	for _, st := range alive {
		if _, ok := tracked[st.NID]; ok {
			delete(hidden, st.NID)
		}
	}
	return hidden, nil
}

type ConfigCache struct {
	byNID map[int]*domain.BossConfig
}

func NewConfigCache(items []domain.BossConfig) *ConfigCache {
	c := &ConfigCache{byNID: make(map[int]*domain.BossConfig, len(items))}
	for i := range items {
		it := items[i]
		c.byNID[it.NID] = &it
	}
	return c
}

func (c *ConfigCache) LookupConfig(nid int) (*domain.BossConfig, bool) {
	v, ok := c.byNID[nid]
	return v, ok
}

func (s *Service) LookupConfig(nid int) (*domain.BossConfig, bool) {
	if s == nil || s.configs == nil {
		return nil, false
	}
	return s.configs.LookupConfig(nid)
}
