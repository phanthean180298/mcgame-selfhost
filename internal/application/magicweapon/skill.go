// Open-sourced by BaoLT

// The template lists the skills of a weapon as "base|pool|pool|pool": the first position is the base skill, the others
// draw a level 1 skill from their pool in TBL_PLAN. Only a growing skill the weapon already has can be rolled again.
package magicweapon

import (
	"context"
	"errors"
	"math/rand"
	"slices"
	"strconv"
	"strings"

	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const (
	SkillUseEnvMW     = 5
	baseSkillPosition = 1
	skillPlanType     = 7
)

func (s *Service) GetMWSkills(ctx context.Context, charID, equipItemID int64) (map[string]int, error) {
	it, tpl, err := s.loadWeapon(ctx, charID, equipItemID)
	if err != nil {
		return nil, err
	}
	if !domainmw.IsMainTemplate(tpl) {
		return map[string]int{}, nil
	}
	skills := domainmw.TSlotMap(it)
	delete(skills, strconv.Itoa(baseSkillPosition))
	return skills, nil
}

func (s *Service) ResetMagicWeaponSkill(ctx context.Context, charID, equipItemID, stoneItemID int64, position int) (*SkillResetResult, *domainitem.Item, error) {
	equip, tpl, err := s.loadWeapon(ctx, charID, equipItemID)
	if err != nil {
		return nil, nil, err
	}
	oldSkill := domainmw.TSlotValue(equip, position)
	pool := s.growingSkills(tpl, position)
	if !domainmw.IsMainTemplate(tpl) || oldSkill <= 0 || len(pool) == 0 {
		return nil, nil, errNoGrowingSkill
	}
	stone, err := s.loadStone(ctx, charID, stoneItemID, domainmw.StoneSkill, 1)
	if err != nil {
		return nil, nil, err
	}
	candidates := slices.DeleteFunc(slices.Clone(pool), func(skillID int) bool { return skillID == oldSkill })
	if len(candidates) == 0 {
		candidates = pool
	}
	newSkill := candidates[rand.Intn(len(candidates))]
	left, err := s.payStonesAndSpirit(ctx, charID, stone, 1, 0)
	if err != nil {
		return nil, nil, err
	}
	domainmw.SetTSlot(equip, position, newSkill)
	if err := s.persistItem(ctx, equip); err != nil {
		return nil, nil, err
	}

	worn := domainmw.IsMainEquipped(equip)
	if worn && s.skillGranter != nil {
		if err := errors.Join(
			s.skillGranter.RevokeSkillByID(ctx, charID, oldSkill),
			s.skillGranter.GrantSkillByID(ctx, charID, newSkill),
		); err != nil {
			s.logger.Warn("MW skill not swapped on the character", zap.Int64("char_id", charID), zap.Error(err))
		}
	}
	s.logger.Info("MW skill reset", zap.Int64("char_id", charID), zap.Int64("item_id", equip.ID),
		zap.Int("position", position), zap.Int("new_sid", newSkill))
	return &SkillResetResult{
		Success: true, StoneRemaining: left, NewSkillID: newSkill, WasEquipped: worn,
	}, equip, nil
}

func (s *Service) growingSkills(tpl *models.EquiptTemplateTemplate, position int) []int {
	pools := strings.Split(tpl.ArtifactSkill, "|")
	if position <= baseSkillPosition || position > len(pools) {
		return nil
	}
	rows := s.gameData.PlansOf(strings.TrimSpace(pools[position-1]))
	skills := make([]int, 0, len(rows))
	for _, row := range rows {
		if int(row.T) == skillPlanType {
			skills = append(skills, int(row.Ii))
		}
	}
	return skills
}
