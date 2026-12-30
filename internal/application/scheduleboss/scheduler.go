// Open-sourced by BaoLT

// Scheduler ticks every TickInterval and spawns due boss rows.
// While the switch is off nothing spawns and living bosses are hidden; their rows stay, so they return with the switch.
// Broadcasts onNpcOn to (channel, map) for each spawn that actually flipped from dead to alive.
package scheduleboss

import (
	"context"
	"sync"
	"time"

	"go.uber.org/zap"

	domain "mcgame-server/internal/domain/scheduleboss"
)

const defaultInterval = 30 * time.Second

type Scheduler struct {
	svc      *Service
	state    domain.StateRepo
	logger   *zap.Logger
	interval func() time.Duration
	channels []int
	hidden   bool

	startOnce sync.Once
	stopOnce  sync.Once
	stopCh    chan struct{}
	wg        sync.WaitGroup
}

func NewScheduler(svc *Service, state domain.StateRepo, logger *zap.Logger) *Scheduler {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Scheduler{
		svc:      svc,
		state:    state,
		logger:   logger,
		interval: func() time.Duration { return defaultInterval },
		stopCh:   make(chan struct{}),
	}
}

func (s *Scheduler) WithInterval(interval func() time.Duration) *Scheduler {
	s.interval = interval
	return s
}

func (s *Scheduler) WithChannels(channels []int) *Scheduler {
	s.channels = channels
	return s
}

func (s *Scheduler) followSwitch(ctx context.Context) error {
	off := !s.svc.isOn()
	if off == s.hidden || s.svc.scene == nil || s.svc.payloads == nil {
		return nil
	}
	for _, channelID := range s.channels {
		alive, err := s.state.ListAliveByChannel(ctx, channelID)
		if err != nil {
			return err
		}
		for _, row := range alive {
			cfg, ok := s.svc.configs.LookupConfig(row.NID)
			if !ok || !cfg.Eligible() {
				continue
			}
			if off {
				s.svc.scene.BroadcastToScene(channelID, cfg.MapID, 0, CallbackBossOff, row.NID)
			} else {
				s.svc.scene.BroadcastToScene(channelID, cfg.MapID, 0, CallbackBossOn, s.svc.payloads.BuildBossOn(*cfg))
			}
		}
	}
	s.hidden = off
	return nil
}

func (s *Scheduler) Start(ctx context.Context) {
	s.startOnce.Do(func() {
		s.wg.Add(1)
		go s.run(ctx)
	})
}

func (s *Scheduler) Stop() {
	s.stopOnce.Do(func() { close(s.stopCh) })
	s.wg.Wait()
}

func (s *Scheduler) run(ctx context.Context) {
	defer s.wg.Done()
	every := s.wait()
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-s.stopCh:
			return
		case <-t.C:
			if err := s.tickOnce(ctx); err != nil {
				s.logger.Warn("scheduleboss tick error", zap.Error(err))
			}
			if now := s.wait(); now != every {
				every = now
				t.Reset(every)
			}
		}
	}
}

func (s *Scheduler) wait() time.Duration {
	if every := s.interval(); every > 0 {
		return every
	}
	return defaultInterval
}

func (s *Scheduler) tickOnce(ctx context.Context) error {
	if err := s.followSwitch(ctx); err != nil {
		return err
	}
	if !s.svc.isOn() {
		return nil
	}
	now := s.svc.clock()
	due, err := s.state.FetchDueSpawns(ctx, now)
	if err != nil {
		return err
	}
	for _, row := range due {
		cfg, ok := s.svc.configs.LookupConfig(row.NID)
		if !ok || !cfg.Eligible() {
			continue
		}
		changed, err := s.state.MarkAlive(ctx, row.NID, row.ChannelID, now)
		if err != nil {
			s.logger.Warn("MarkAlive failed", zap.Int("nid", row.NID), zap.Error(err))
			continue
		}
		if !changed {
			continue
		}
		if s.svc.scene == nil || s.svc.payloads == nil {
			continue
		}
		payload := s.svc.payloads.BuildBossOn(*cfg)
		s.svc.scene.BroadcastToScene(row.ChannelID, cfg.MapID, 0, CallbackBossOn, payload)
	}
	return nil
}
