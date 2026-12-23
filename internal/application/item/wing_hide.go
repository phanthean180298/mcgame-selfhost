// Open-sourced by BaoLT

// The "hide wings" tick of the character panel, kept beside the "hide costume" one.
package item

import (
	"context"

	domainchar "mcgame-server/internal/domain/character"

	"go.uber.org/zap"
)

const interfaceSettingWingHide = "wingHide"

func WingHiddenFromCharacter(char *domainchar.Character) bool {
	if char == nil {
		return false
	}
	settings, _ := char.PMProcessData[interfaceSettingsPMKey].(map[string]interface{})
	switch value := settings[interfaceSettingWingHide].(type) {
	case bool:
		return value
	case int:
		return value != 0
	case int64:
		return value != 0
	case float64:
		return value != 0
	}
	return false
}

func (s *Service) wingHidden(ctx context.Context, charID int64) bool {
	if s.charRepo == nil {
		return false
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		s.logger.Warn("hide wings setting not read", zap.Int64("character_id", charID), zap.Error(err))
		return false
	}
	return WingHiddenFromCharacter(char)
}
