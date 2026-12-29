// The land of a guild: what the leader builds and researches, what members give, and what guild deeds bring in.
// Every change is one locked step in the database; a refusal comes back as an error whose words the player can read.
package guild

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/grant"
	domainguild "mcgame-server/internal/domain/guild"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

var (
	ErrStoreFull = pkgerrors.Refusal("Kho bang đã đầy, hãy xây hoặc nâng cấp kho bang.")
	refusals     = map[domainguild.Step]error{
		domainguild.StepNotLeader: pkgerrors.Refusal("Chỉ bang chủ mới làm được việc này."),
		domainguild.StepUnknown:   pkgerrors.Refusal("Yêu cầu không hợp lệ."),
		domainguild.StepTaken:     pkgerrors.Refusal("Chỗ này đang được xây hoặc đã có công trình."),
		domainguild.StepPlace:     pkgerrors.Refusal("Đại sảnh bang hội chỉ xây được ở vị trí đại sảnh, các công trình khác xây ở vị trí còn lại."),
		domainguild.StepLimit:     pkgerrors.Refusal("Bang đã có đủ số công trình loại này."),
		domainguild.StepNeeds:     pkgerrors.Refusal("Chưa có đủ công trình cần thiết."),
		domainguild.StepMissing:   pkgerrors.Refusal("Bang hội không đủ tiền, kinh nghiệm hoặc nguyên liệu."),
		domainguild.StepOrder:     pkgerrors.Refusal("Cần mở cấp trước của kỹ năng này."),
		domainguild.StepLevel:     pkgerrors.Refusal("Cấp bang hội không đủ"),
		domainguild.StepOther:     pkgerrors.Refusal("Chỉ có thể chồng vật phẩm cùng loại trong kho bang hội."),
	}
)

type LandRepository interface {
	ListBuildings(ctx context.Context, guildID int64) ([]domainguild.Building, error)
	StartBuilding(ctx context.Context, guildID, actorID int64, place, tid int, isNew bool) (domainguild.Step, int64, error)
	CancelBuilding(ctx context.Context, guildID, actorID, buildingID int64) (domainguild.Step, int, error)
	FinishBuilding(ctx context.Context, guildID, actorID, buildingID int64) (domainguild.Finished, error)
	DevelopSkill(ctx context.Context, guildID, actorID int64, skillID int) (domainguild.Step, error)
	AddIncome(ctx context.Context, guildID, characterID int64, income domainguild.Income) (bool, error)
	TakeFunds(ctx context.Context, guildID, amount int64, reason string) (int64, error)
	DonateMoney(ctx context.Context, guildID, characterID int64, gift domainguild.MoneyGift) error
	DonateMaterial(ctx context.Context, guildID, characterID int64, gift domainguild.MaterialGift) ([]*domainguild.GuildWarehouseSlot, error)
	MoveMaterial(ctx context.Context, guildID int64, from, to int) (domainguild.StoreMove, error)
	DropMaterial(ctx context.Context, guildID, actorID, slotID int64) (domainguild.StoreDrop, error)
	StorePages(ctx context.Context, guildID int64) (int, error)
}

type Spender interface {
	Spend(ctx context.Context, spend grant.Spend, store grant.SpendStore) (*grant.Taken, error)
}

type IncomeTeller func(ctx context.Context, guildID, characterID int64, income domainguild.Income)

func (s *Service) SetSpender(spender Spender) {
	s.spender = spender
}

func (s *Service) SetIncomeTeller(tell IncomeTeller) {
	s.tellIncome = tell
}

func (s *Service) Buildings(ctx context.Context, guildID int64) ([]domainguild.Building, error) {
	return s.repo.ListBuildings(ctx, guildID)
}

func (s *Service) StartBuilding(ctx context.Context, guildID, actorID int64, place, tid int, isNew bool) (int64, error) {
	step, buildingID, err := s.repo.StartBuilding(ctx, guildID, actorID, place, tid, isNew)
	if err != nil {
		return 0, err
	}
	return buildingID, refusals[step]
}

func (s *Service) CancelBuilding(ctx context.Context, guildID, actorID, buildingID int64) (int, error) {
	step, place, err := s.repo.CancelBuilding(ctx, guildID, actorID, buildingID)
	if err != nil {
		return 0, err
	}
	return place, refusals[step]
}

func (s *Service) FinishBuilding(ctx context.Context, guildID, actorID, buildingID int64) (domainguild.Finished, error) {
	done, err := s.repo.FinishBuilding(ctx, guildID, actorID, buildingID)
	if err != nil {
		return domainguild.Finished{}, err
	}
	return done, refusals[done.Step]
}

func (s *Service) DevelopSkill(ctx context.Context, guildID, actorID int64, skillID int) error {
	step, err := s.repo.DevelopSkill(ctx, guildID, actorID, skillID)
	if err != nil {
		return err
	}
	return refusals[step]
}

func (s *Service) MoveMaterial(ctx context.Context, guildID int64, from, to int) (domainguild.StoreMove, error) {
	move, err := s.repo.MoveMaterial(ctx, guildID, from, to)
	if err != nil {
		return domainguild.StoreMove{}, err
	}
	return move, refusals[move.Step]
}

func (s *Service) DropMaterial(ctx context.Context, guildID, actorID, slotID int64) (domainguild.StoreDrop, error) {
	drop, err := s.repo.DropMaterial(ctx, guildID, actorID, slotID)
	if err != nil {
		return domainguild.StoreDrop{}, err
	}
	return drop, refusals[drop.Step]
}

func (s *Service) DonateMoney(ctx context.Context, guildID, characterID int64, gift domainguild.MoneyGift) (*grant.Taken, error) {
	if s.spender == nil {
		return nil, grant.ErrOffline
	}
	spend := grant.Spend{CharacterID: characterID, Money: gift.Money, Gold: gift.Gold, PointType: character.CurrencyDonateContrib, Points: gift.Points}
	return s.spender.Spend(ctx, spend, func(ctx context.Context, _ grant.Taken) error {
		return s.repo.DonateMoney(ctx, guildID, characterID, gift)
	})
}

func (s *Service) DonateMaterial(ctx context.Context, guildID, characterID int64, gift domainguild.MaterialGift) (*grant.Taken, []*domainguild.GuildWarehouseSlot, error) {
	if s.spender == nil {
		return nil, nil, grant.ErrOffline
	}
	spend := grant.Spend{
		CharacterID: characterID, ItemID: gift.ItemID, ItemCount: gift.ItemCount, BoundToo: true,
		PointType: character.CurrencyDonateContrib, Points: gift.Points,
	}
	var slots []*domainguild.GuildWarehouseSlot
	taken, err := s.spender.Spend(ctx, spend, func(ctx context.Context, _ grant.Taken) error {
		stored, err := s.repo.DonateMaterial(ctx, guildID, characterID, gift)
		slots = stored
		return err
	})
	if err != nil {
		return nil, nil, err
	}
	return taken, slots, nil
}

func (s *Service) EarnForGuild(ctx context.Context, characterID int64, income domainguild.Income) error {
	g, err := s.repo.GetByMemberID(ctx, characterID)
	if err != nil {
		return fmt.Errorf("failed to get guild by member: %w", err)
	}
	if g == nil {
		return ErrNotInGuild
	}
	if err := s.addIncome(ctx, g.ID, characterID, income); err != nil {
		return err
	}
	if s.tellIncome != nil {
		s.tellIncome(ctx, g.ID, characterID, income)
	}
	return nil
}

func (s *Service) addIncome(ctx context.Context, guildID, characterID int64, income domainguild.Income) error {
	added, err := s.repo.AddIncome(ctx, guildID, characterID, income)
	if err != nil {
		return err
	}
	if !added {
		return ErrGuildNotFound
	}
	s.logger.Info("Guild income", zap.Int64("guild_id", guildID), zap.Int64("character_id", characterID),
		zap.String("reason", income.Reason), zap.Int64("exp", income.Experience), zap.Int64("funds", income.Funds), zap.Int64("points", income.Contribution))
	return nil
}
