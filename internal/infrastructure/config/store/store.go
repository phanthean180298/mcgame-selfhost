// Open-sourced by BaoLT

// Live config Store backed by Postgres tables under public schema.
// Holds typed snapshots refreshed via LISTEN/NOTIFY for sub-second propagation.
// All accessors are lock-free reads of an immutable snapshot value.
package store

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"sync"
	"time"

	domainactivity "mcgame-server/internal/domain/activity"
	domainfarm "mcgame-server/internal/domain/farm"

	"github.com/jackc/pgx/v5/pgxpool"
	"go.uber.org/zap"
)

type GatewayLineStatusHandler func(line GatewayLine, oldStatus, newStatus string)
type MaintenanceModeHandler func(oldEnabled, newEnabled bool)
type DataTableHandler func(ctx context.Context, table string) error

type Store struct {
	pool *pgxpool.Pool
	log  *zap.Logger

	mu   sync.RWMutex
	snap snapshot

	handlerMu                sync.Mutex
	gatewayLineStatusHandler GatewayLineStatusHandler
	maintenanceModeHandler   MaintenanceModeHandler
	dataTables               []string
	dataTableHandler         DataTableHandler

	cancel context.CancelFunc
	done   chan struct{}
}

func New(ctx context.Context, pool *pgxpool.Pool, log *zap.Logger) (*Store, error) {
	s := &Store{
		pool: pool,
		log:  log,
		snap: defaultSnapshot(),
		done: make(chan struct{}),
	}

	if err := s.refreshAll(ctx); err != nil {
		return nil, fmt.Errorf("initial config load: %w", err)
	}

	listenCtx, cancel := context.WithCancel(context.Background())
	s.cancel = cancel
	go s.runListener(listenCtx)

	return s, nil
}

func (s *Store) Close() {
	if s.cancel != nil {
		s.cancel()
	}
	select {
	case <-s.done:
	case <-time.After(2 * time.Second):
	}
}

func (s *Store) read() snapshot {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.snap
}

func (s *Store) write(mutate func(*snapshot)) {
	s.mu.Lock()
	defer s.mu.Unlock()
	mutate(&s.snap)
}

func (s *Store) SetGatewayLineStatusHandler(h GatewayLineStatusHandler) {
	s.handlerMu.Lock()
	s.gatewayLineStatusHandler = h
	s.handlerMu.Unlock()
}

func (s *Store) gatewayLineStatusHandlerFn() GatewayLineStatusHandler {
	s.handlerMu.Lock()
	defer s.handlerMu.Unlock()
	return s.gatewayLineStatusHandler
}

func (s *Store) SetMaintenanceModeHandler(h MaintenanceModeHandler) {
	s.handlerMu.Lock()
	s.maintenanceModeHandler = h
	s.handlerMu.Unlock()
}

func (s *Store) SetDataTableHandler(tables []string, h DataTableHandler) {
	s.handlerMu.Lock()
	s.dataTables, s.dataTableHandler = tables, h
	s.handlerMu.Unlock()
}

func (s *Store) dataTableHandlerFn() ([]string, DataTableHandler) {
	s.handlerMu.Lock()
	defer s.handlerMu.Unlock()
	return s.dataTables, s.dataTableHandler
}

func (s *Store) reloadDataTables(ctx context.Context) {
	tables, reload := s.dataTableHandlerFn()
	for _, table := range tables {
		if err := reload(ctx, table); err != nil {
			s.log.Warn("game data reload failed", zap.String("table", table), zap.Error(err))
		}
	}
}

func (s *Store) maintenanceModeHandlerFn() MaintenanceModeHandler {
	s.handlerMu.Lock()
	defer s.handlerMu.Unlock()
	return s.maintenanceModeHandler
}

func (s *Store) GatewayLines() []GatewayLine {
	snap := s.read()
	out := make([]GatewayLine, len(snap.Lines))
	copy(out, snap.Lines)
	return out
}

func (s *Store) GatewayLine(id int) (GatewayLine, bool) {
	snap := s.read()
	for _, line := range snap.Lines {
		if line.ID == id {
			return line, true
		}
	}
	return GatewayLine{}, false
}

func (s *Store) MaintenanceMode() bool           { return s.read().MaintenanceMode }
func (s *Store) LoginEnabled() bool              { return s.read().LoginEnabled }
func (s *Store) AnnouncementBanner() string      { return s.read().AnnouncementBanner }
func (s *Store) GlobalMaxPlayers() int           { return s.read().GlobalMaxPlayers }
func (s *Store) IdentityRequired() bool          { return s.read().IdentityRequired }
func (s *Store) AlertAccounts() int              { return s.read().AlertAccounts }
func (s *Store) AlertLongHours() int             { return s.read().AlertLongHours }
func (s *Store) AlertBotScore() int              { return s.read().AlertBotScore }
func (s *Store) MinorDailyMinutes() int          { return s.read().MinorDailyMinutes }
func (s *Store) AgeRating() string               { return s.read().AgeRating }
func (s *Store) ScheduleBossEnabled() bool       { return s.read().ScheduleBossEnabled }
func (s *Store) ScheduleBossTick() time.Duration { return s.read().ScheduleBossTick }
func (s *Store) AuditRetentionDays() int         { return s.read().AuditRetentionDays }
func (s *Store) SnapshotDays() int               { return s.read().SnapshotDays }

func (s *Store) BannedWords() []string { return s.read().BannedWords }

func (s *Store) LoginLockout() (int, time.Duration) {
	snap := s.read()
	return snap.LoginLockoutAttempts, snap.LoginLockoutWindow
}

var offUnlessSet = map[string]bool{"trade": true, "auction": true, "gold_transfer": true, "guild_material": true}

func (s *Store) FeatureEnabled(name string) bool {
	snap := s.read()
	if v, ok := snap.FeaturesEnabled[strings.ToLower(name)]; ok {
		return v
	}
	return !offUnlessSet[strings.ToLower(name)]
}

func (s *Store) refreshAll(ctx context.Context) error {
	if err := s.refreshGateway(ctx); err != nil {
		return fmt.Errorf("gateway_config: %w", err)
	}
	if err := s.refreshKV(ctx, TableServerSettings); err != nil {
		return fmt.Errorf("server_settings: %w", err)
	}
	if err := s.refreshKV(ctx, TableGameTuning); err != nil {
		return fmt.Errorf("game_tuning: %w", err)
	}
	if err := s.refreshKV(ctx, TableGMSettings); err != nil {
		return fmt.Errorf("gm_settings: %w", err)
	}
	if err := s.refreshEvents(ctx); err != nil {
		return fmt.Errorf("event_schedule: %w", err)
	}
	if err := s.refreshNPCs(ctx); err != nil {
		return fmt.Errorf("npc_schedule: %w", err)
	}
	if err := s.refreshTimedMultipliers(ctx); err != nil {
		return fmt.Errorf("timed_multipliers: %w", err)
	}
	return nil
}

func (s *Store) refreshGateway(ctx context.Context) error {
	rows, err := s.pool.Query(ctx, `select * from public.list_gateway_config()`)
	if err != nil {
		return err
	}
	defer rows.Close()

	lines := make([]GatewayLine, 0, 8)
	for rows.Next() {
		var (
			id         int16
			name       string
			url        string
			maxClients int32
			auction    bool
			guild      bool
			status     string
			sortOrder  int16
			createdAt  time.Time
			updatedAt  time.Time
		)
		if err := rows.Scan(&id, &name, &url, &maxClients, &auction, &guild, &status, &sortOrder, &createdAt, &updatedAt); err != nil {
			return err
		}
		lines = append(lines, GatewayLine{
			ID:         int(id),
			Name:       name,
			URL:        url,
			MaxClients: int(maxClients),
			Auction:    auction,
			Guild:      guild,
			Status:     status,
			SortOrder:  int(sortOrder),
			UpdatedAt:  updatedAt,
		})
	}
	if err := rows.Err(); err != nil {
		return err
	}

	oldByID := make(map[int]GatewayLine, len(lines))
	for _, l := range s.read().Lines {
		oldByID[l.ID] = l
	}

	s.write(func(snap *snapshot) {
		snap.Lines = lines
	})

	handler := s.gatewayLineStatusHandlerFn()
	if handler != nil {
		for _, newLine := range lines {
			oldLine, hadPrev := oldByID[newLine.ID]
			if !hadPrev {
				continue
			}
			if oldLine.Status == newLine.Status {
				continue
			}
			go handler(newLine, oldLine.Status, newLine.Status)
		}
	}

	return nil
}

func (s *Store) refreshKV(ctx context.Context, table string) error {
	fn := ""
	switch table {
	case TableServerSettings:
		fn = "public.list_server_settings"
	case TableGameTuning:
		fn = "public.list_game_tuning"
	case TableGMSettings:
		fn = "public.list_gm_settings"
	default:
		return fmt.Errorf("unknown kv table: %s", table)
	}

	rows, err := s.pool.Query(ctx, `select * from `+fn+`()`)
	if err != nil {
		return err
	}
	defer rows.Close()

	values := make(map[string]json.RawMessage, 16)
	for rows.Next() {
		var (
			key       string
			value     json.RawMessage
			category  string
			desc      *string
			updatedAt time.Time
		)
		if table == TableGameTuning {
			if err := rows.Scan(&key, &value, &category, &desc, &updatedAt); err != nil {
				return err
			}
		} else {
			if err := rows.Scan(&key, &value, &desc, &updatedAt); err != nil {
				return err
			}
		}
		values[key] = value
	}
	if err := rows.Err(); err != nil {
		return err
	}

	oldSnap := s.read()

	defaults := defaultSnapshot()
	s.write(func(snap *snapshot) {
		switch table {
		case TableServerSettings:
			snap.MaintenanceMode = decodeBool(values["maintenance_mode"], defaults.MaintenanceMode)
			snap.LoginEnabled = decodeBool(values["login_enabled"], defaults.LoginEnabled)
			snap.AnnouncementBanner = decodeString(values["announcement_banner"], defaults.AnnouncementBanner)
			snap.GlobalMaxPlayers = decodeInt(values["global_max_players"], defaults.GlobalMaxPlayers)
			snap.IdentityRequired = decodeBool(values["identity_required"], defaults.IdentityRequired)
			snap.MinorDailyMinutes = decodeInt(values["minor_daily_minutes"], defaults.MinorDailyMinutes)
			snap.AlertAccounts = decodeInt(values["alert_address_accounts"], defaults.AlertAccounts)
			snap.AlertLongHours = decodeInt(values["alert_long_hours"], defaults.AlertLongHours)
			snap.AlertBotScore = decodeInt(values["alert_bot_score"], defaults.AlertBotScore)
			snap.AgeRating = decodeString(values["age_rating"], defaults.AgeRating)
		case TableGameTuning:
			snap.ExpMultiplier = decodeFloat(values["exp_multiplier"], defaults.ExpMultiplier)
			snap.DropMultiplier = decodeFloat(values["drop_multiplier"], defaults.DropMultiplier)
			snap.GoldMultiplier = decodeFloat(values["gold_multiplier"], defaults.GoldMultiplier)
			snap.ManorLevelWeights = decodeLevelWeights(values["manor_level_weights"], defaults.ManorLevelWeights)
			snap.HandbookLimits = domainactivity.HandbookLimits{
				EachBoss: decodeCount(values["handbook_boss_daily"], defaults.HandbookLimits.EachBoss),
				PerDay:   decodeCount(values["handbook_total_daily"], defaults.HandbookLimits.PerDay),
			}
			snap.ScheduleBossEnabled = decodeBool(values["schedule_boss_enabled"], defaults.ScheduleBossEnabled)
			tickSeconds := decodeInt(values["schedule_boss_tick_seconds"], int(defaults.ScheduleBossTick/time.Second))
			if tickSeconds <= 0 {
				tickSeconds = int(defaults.ScheduleBossTick / time.Second)
			}
			snap.ScheduleBossTick = time.Duration(tickSeconds) * time.Second

			features := make(map[string]bool, len(values))
			for key, raw := range values {
				if !strings.HasPrefix(key, "feature_") {
					continue
				}
				name := strings.TrimPrefix(key, "feature_")
				name = strings.TrimSuffix(name, "_enabled")
				features[strings.ToLower(name)] = decodeBool(raw, true)
			}
			snap.FeaturesEnabled = features
		case TableGMSettings:
			snap.AuditRetentionDays = decodeInt(values["audit_retention_days"], defaults.AuditRetentionDays)
			snap.SnapshotDays = max(decodeInt(values["character_snapshot_days"], defaults.SnapshotDays), 1)
			snap.LoginLockoutAttempts = decodeInt(values["login_lockout_attempts"], defaults.LoginLockoutAttempts)
			lockoutMin := decodeInt(values["login_lockout_minutes"], int(defaults.LoginLockoutWindow/time.Minute))
			if lockoutMin <= 0 {
				lockoutMin = int(defaults.LoginLockoutWindow / time.Minute)
			}
			snap.LoginLockoutWindow = time.Duration(lockoutMin) * time.Minute
			snap.BannedWords = splitWords(decodeString(values["banned_words"], defaultBannedWords))
		}
	})

	newSnap := s.read()
	if oldSnap.MaintenanceMode != newSnap.MaintenanceMode {
		if h := s.maintenanceModeHandlerFn(); h != nil {
			go h(oldSnap.MaintenanceMode, newSnap.MaintenanceMode)
		}
	}

	return nil
}

func (s *Store) refreshByTable(ctx context.Context, table string) error {
	if tables, reload := s.dataTableHandlerFn(); slices.Contains(tables, table) {
		return reload(ctx, table)
	}
	switch table {
	case TableGateway:
		return s.refreshGateway(ctx)
	case TableServerSettings, TableGameTuning, TableGMSettings:
		return s.refreshKV(ctx, table)
	case TableEventSchedule:
		return s.refreshEvents(ctx)
	case TableNPCSchedule:
		return s.refreshNPCs(ctx)
	case TableMultipliers:
		return s.refreshTimedMultipliers(ctx)
	default:
		return s.refreshAll(ctx)
	}
}

func (s *Store) ManorLevelWeights() domainfarm.LevelWeights { return s.read().ManorLevelWeights }

func (s *Store) HandbookLimits() domainactivity.HandbookLimits { return s.read().HandbookLimits }
