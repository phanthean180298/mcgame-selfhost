// Open-sourced by BaoLT

// Social service handles friend and relationship use cases.
// Provides relationship lists, friend lists, and blacklist management.
// Integrates with online checker for real-time status updates.
package social

import (
	"context"
	"fmt"
	"time"

	"mcgame-server/internal/domain/social"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type OnlineChecker interface {
	IsCharacterOnline(characterID string) bool
}

type CharacterInfoProvider interface {
	GetCharacterBasicInfo(ctx context.Context, characterID int64) (*social.CharacterOnlineData, error)
	GetCharacterIDByName(ctx context.Context, name string) (int64, string, error) // Returns ID and exact Name
	GetCharacterNameByID(ctx context.Context, characterID int64) (string, error)
}

type Service struct {
	repo         social.Repository
	infoProvider CharacterInfoProvider
	onlineCheck  OnlineChecker
	logger       *zap.Logger
}

func NewService(repo social.Repository, infoProvider CharacterInfoProvider, logger *zap.Logger) *Service {
	return &Service{
		repo:         repo,
		infoProvider: infoProvider,
		logger:       logger,
	}
}

func (s *Service) SetOnlineChecker(checker OnlineChecker) {
	s.onlineCheck = checker
}

func (s *Service) GetRelationshipList(ctx context.Context, characterID int64) ([]map[string]any, error) {
	relationships, err := s.repo.FindByCharacterID(ctx, characterID)
	if err != nil {
		s.logger.Error("Failed to get relationships",
			zap.Int64("character_id", characterID),
			zap.Error(err))
		return nil, err
	}

	result := make([]map[string]any, 0, len(relationships))
	for _, rel := range relationships {
		var onlineData *social.CharacterOnlineData

		if s.onlineCheck != nil && s.onlineCheck.IsCharacterOnline(fmt.Sprintf("%d", rel.OtherID)) {
			onlineData, err = s.infoProvider.GetCharacterBasicInfo(ctx, rel.OtherID)
			if err != nil {
				s.logger.Warn("Failed to get character info for online friend",
					zap.Int64("friend_id", rel.OtherID),
					zap.Error(err))
				onlineData = nil
			}
		}

		result = append(result, rel.ToDTO(onlineData))
	}

	s.logger.Debug("Retrieved relationship list",
		zap.Int64("character_id", characterID),
		zap.Int("count", len(result)))

	return result, nil
}

func (s *Service) GetFriendList(ctx context.Context, characterID int64) ([]map[string]any, error) {
	friends, err := s.repo.FindFriends(ctx, characterID)
	if err != nil {
		s.logger.Error("Failed to get friends",
			zap.Int64("character_id", characterID),
			zap.Error(err))
		return nil, err
	}

	result := make([]map[string]any, 0, len(friends))
	for _, rel := range friends {
		var onlineData *social.CharacterOnlineData

		if s.onlineCheck != nil && s.onlineCheck.IsCharacterOnline(fmt.Sprintf("%d", rel.OtherID)) {
			onlineData, err = s.infoProvider.GetCharacterBasicInfo(ctx, rel.OtherID)
			if err != nil {
				s.logger.Warn("Failed to get character info for online friend",
					zap.Int64("friend_id", rel.OtherID),
					zap.Error(err))
				onlineData = nil
			}
		}

		result = append(result, rel.ToDTO(onlineData))
	}

	return result, nil
}

func (s *Service) GetBlacklist(ctx context.Context, characterID int64) ([]map[string]any, error) {
	blacklist, err := s.repo.FindBlacklist(ctx, characterID)
	if err != nil {
		s.logger.Error("Failed to get blacklist",
			zap.Int64("character_id", characterID),
			zap.Error(err))
		return nil, err
	}

	result := make([]map[string]any, 0, len(blacklist))
	for _, rel := range blacklist {
		result = append(result, rel.ToDTO(nil))
	}

	return result, nil
}

func (s *Service) GetBlacklistForLogin(ctx context.Context, characterID int64) ([]interface{}, error) {
	blacklist, err := s.repo.FindBlacklist(ctx, characterID)
	if err != nil {
		s.logger.Error("Failed to get blacklist for login",
			zap.Int64("character_id", characterID),
			zap.Error(err))
		return nil, err
	}

	result := make([]interface{}, 0, len(blacklist))
	for _, rel := range blacklist {
		result = append(result, rel.ToBlacklistDTO(characterID))
	}

	return result, nil
}

func (s *Service) IsCharacterOnline(characterID int64) bool {
	if s.onlineCheck == nil {
		return false
	}
	return s.onlineCheck.IsCharacterOnline(fmt.Sprintf("%d", characterID))
}

func (s *Service) GetCharacterName(ctx context.Context, characterID int64) (string, error) {
	return s.infoProvider.GetCharacterNameByID(ctx, characterID)
}

func (s *Service) AddRelationshipByName(ctx context.Context, characterID int64, otherName string, relType int) (map[string]any, error) {
	otherID, exactName, err := s.infoProvider.GetCharacterIDByName(ctx, otherName)
	if err != nil {
		return nil, err
	}

	if characterID == otherID {
		return nil, fmt.Errorf("cannot add yourself")
	}

	exists, err := s.repo.Exists(ctx, characterID, otherID, relType)
	if err != nil {
		return nil, err
	}
	if exists {
		return nil, fmt.Errorf("relationship already exists")
	}

	rel := &social.Relationship{
		CharacterID: characterID,
		OtherID:     otherID,
		OtherName:   exactName,
		Type:        relType,
		CreatedAt:   time.Now(),
	}

	if err := s.repo.Create(ctx, rel); err != nil {
		return nil, err
	}

	var onlineData *social.CharacterOnlineData
	if s.onlineCheck != nil && s.onlineCheck.IsCharacterOnline(fmt.Sprintf("%d", otherID)) {
		onlineData, _ = s.infoProvider.GetCharacterBasicInfo(ctx, otherID)
	}

	return rel.ToDTO(onlineData), nil
}

func (s *Service) DeleteRelationship(ctx context.Context, characterID, otherID int64, relType int) error {
	return s.repo.Delete(ctx, characterID, otherID, relType)
}

func (s *Service) DeleteRelationshipByID(ctx context.Context, characterID int64, relationshipID int64) error {
	rel, err := s.repo.FindByID(ctx, relationshipID)
	if err != nil {
		return err
	}
	if rel.CharacterID != characterID {
		return pkgerrors.ErrUnauthorized
	}
	return s.repo.DeleteByID(ctx, characterID, relationshipID, rel.Type)
}
