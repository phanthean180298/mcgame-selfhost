// Open-sourced by BaoLT

// Typed value snapshots backing the live config Store.
// Public surface for handlers that need runtime-tunable values.
package store

import (
	"encoding/json"
	"strings"
	"time"

	domainactivity "mcgame-server/internal/domain/activity"
	domainfarm "mcgame-server/internal/domain/farm"
)

type GatewayLine struct {
	ID         int
	Name       string
	URL        string
	MaxClients int
	Auction    bool
	Guild      bool
	Status     string
	SortOrder  int
	UpdatedAt  time.Time
}

func (g GatewayLine) IsOnline() bool { return g.Status == "online" }

type snapshot struct {
	Lines []GatewayLine

	MaintenanceMode    bool
	LoginEnabled       bool
	AnnouncementBanner string
	GlobalMaxPlayers   int
	IdentityRequired   bool
	MinorDailyMinutes  int
	AgeRating          string
	AlertAccounts      int
	AlertLongHours     int
	AlertBotScore      int

	ExpMultiplier       float64
	DropMultiplier      float64
	GoldMultiplier      float64
	ManorLevelWeights   domainfarm.LevelWeights
	HandbookLimits      domainactivity.HandbookLimits
	TimedMultipliers    []TimedMultiplier
	ScheduleBossEnabled bool
	ScheduleBossTick    time.Duration
	FeaturesEnabled     map[string]bool

	AuditRetentionDays   int
	SnapshotDays         int
	LoginLockoutAttempts int
	LoginLockoutWindow   time.Duration
	BannedWords          []string
}

func defaultSnapshot() snapshot {
	return snapshot{
		Lines:                nil,
		MaintenanceMode:      false,
		LoginEnabled:         true,
		AnnouncementBanner:   "",
		GlobalMaxPlayers:     0,
		MinorDailyMinutes:    60,
		AgeRating:            "16+",
		AlertAccounts:        5,
		AlertLongHours:       16,
		AlertBotScore:        60,
		ExpMultiplier:        1.0,
		DropMultiplier:       1.0,
		GoldMultiplier:       1.0,
		ManorLevelWeights:    domainfarm.DefaultLevelWeights,
		HandbookLimits:       domainactivity.DefaultHandbookLimits,
		ScheduleBossEnabled:  true,
		ScheduleBossTick:     30 * time.Second,
		FeaturesEnabled:      map[string]bool{},
		AuditRetentionDays:   90,
		SnapshotDays:         2,
		LoginLockoutAttempts: 5,
		LoginLockoutWindow:   15 * time.Minute,
		BannedWords:          splitWords(defaultBannedWords),
	}
}

const defaultBannedWords = "cặc|lồn|buồi|đụ má|đụ mẹ|địt mẹ|địt|đéo mẹ|vãi lồn|khốn nạn|chó đẻ|óc chó|súc sinh|mẹ kiếp|con đĩ|đồ đĩ|fuck|bitch"

func splitWords(list string) []string {
	var words []string
	for word := range strings.SplitSeq(list, "|") {
		if word = strings.TrimSpace(word); word != "" {
			words = append(words, word)
		}
	}
	return words
}

func decodeBool(raw json.RawMessage, fallback bool) bool {
	if len(raw) == 0 {
		return fallback
	}
	var v bool
	if err := json.Unmarshal(raw, &v); err != nil {
		return fallback
	}
	return v
}

func decodeString(raw json.RawMessage, fallback string) string {
	if len(raw) == 0 {
		return fallback
	}
	var v string
	if err := json.Unmarshal(raw, &v); err != nil {
		return fallback
	}
	return v
}

func decodeFloat(raw json.RawMessage, fallback float64) float64 {
	if len(raw) == 0 {
		return fallback
	}
	var v float64
	if err := json.Unmarshal(raw, &v); err != nil {
		return fallback
	}
	return v
}

func decodeInt(raw json.RawMessage, fallback int) int {
	if len(raw) == 0 {
		return fallback
	}
	var v float64
	if err := json.Unmarshal(raw, &v); err != nil {
		return fallback
	}
	return int(v)
}

func decodeLevelWeights(raw json.RawMessage, fallback domainfarm.LevelWeights) domainfarm.LevelWeights {
	var values []int
	if err := json.Unmarshal(raw, &values); err != nil {
		return fallback
	}
	if weights, ok := domainfarm.LevelWeightsFrom(values); ok {
		return weights
	}
	return fallback
}

func decodeCount(raw json.RawMessage, fallback int) int {
	if count := decodeInt(raw, fallback); count >= 0 {
		return count
	}
	return fallback
}

const (
	TableGateway        = "gateway_config"
	TableServerSettings = "server_settings"
	TableGameTuning     = "game_tuning"
	TableGMSettings     = "gm_settings"
	TableEventSchedule  = "event_schedule"
	TableNPCSchedule    = "npc_schedule"
	TableMultipliers    = "timed_multipliers"
	NotifyChannel       = "config_change"
)
