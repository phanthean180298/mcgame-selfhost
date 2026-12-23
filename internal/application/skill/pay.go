// Open-sourced by BaoLT

// What a skill costs. The client shows experience, silver and guild contribution before the learn
// button; the server takes the same amounts. Bound silver pays first when it covers the whole price,
// otherwise free silver does. A failed save gives everything back.
// Guild skills (use_env 4) need the guild to have opened that level; training skills (use_env 3) are
// learned at level 1 from the skill panel; every other first level comes from a skill book.
package skill

import (
	"context"
	"errors"

	domainchar "mcgame-server/internal/domain/character"
	domainskill "mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	useEnvTraining = 3
	useEnvGuild    = 4
)

var (
	ErrSkillNotLearned     = errors.New("skill not learned yet")
	ErrSkillLevelOrder     = errors.New("skill levels are learned one at a time")
	ErrGuildSkillNotOpened = errors.New("guild has not opened this skill level")
	ErrSkillAlreadyLearned = errors.New("skill already learned")
)

type GuildSkillSource interface {
	GetGuildSkillIDs(ctx context.Context, guildID int64) ([]int, error)
}

func (s *Service) SetGuildSkillSource(source GuildSkillSource) {
	s.guildSkills = source
}

func (s *Service) LearnTrainingSkill(ctx context.Context, charID int64, skillID int) (*domainskill.CharacterSkill, error) {
	return s.learnFirstLevel(ctx, charID, skillID, useEnvTraining)
}

func (s *Service) LearnGuildSkill(ctx context.Context, charID int64, skillID int) (*domainskill.CharacterSkill, error) {
	return s.learnFirstLevel(ctx, charID, skillID, useEnvGuild)
}

func (s *Service) learnFirstLevel(ctx context.Context, charID int64, skillID int, useEnv int) (*domainskill.CharacterSkill, error) {
	template, char, err := s.validateNormalSkillRequest(ctx, charID, skillID, false)
	if err != nil {
		return nil, err
	}
	if int(template.UseEnv) != useEnv || skillTemplateLevel(template) != 1 {
		return nil, pkgerrors.ErrInvalidInput
	}
	learned, err := s.skillRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		return nil, err
	}
	if current, _ := s.findSkillFamilyEntry(learned, template); current != nil {
		return nil, ErrSkillAlreadyLearned
	}
	if err := s.requireGuildSkill(ctx, template, char); err != nil {
		return nil, err
	}
	var entry *domainskill.CharacterSkill
	err = s.payAndSave(ctx, template, char, func() error {
		created, createErr := s.createNormalSkill(ctx, charID, skillID, template, char)
		entry = created
		return createErr
	})
	return entry, err
}

func (s *Service) requireGuildSkill(ctx context.Context, template *models.SkillTemplate, char *domainchar.Character) error {
	if int(template.UseEnv) != useEnvGuild {
		return nil
	}
	if char.GuildID == nil || *char.GuildID <= 0 || s.guildSkills == nil {
		return ErrGuildSkillNotOpened
	}
	opened, err := s.guildSkills.GetGuildSkillIDs(ctx, *char.GuildID)
	if err != nil {
		return err
	}
	for _, id := range opened {
		tpl := s.skillTemplate(id)
		if tpl != nil && tpl.CodeName == template.CodeName && skillTemplateLevel(tpl) >= skillTemplateLevel(template) {
			return nil
		}
	}
	return ErrGuildSkillNotOpened
}

func (s *Service) payAndSave(ctx context.Context, template *models.SkillTemplate, char *domainchar.Character, save func() error) error {
	exp, price := max(int64(template.ExpSkill), 0), max(int64(template.Price), 0)
	contrib := max(int(template.CostGuildContrib), 0)
	if char.Experience < exp {
		return ErrLifeSkillExperienceNotEnough
	}
	if char.Money < price && char.MoneyBind < price {
		return pkgerrors.ErrInsufficientFunds
	}
	if char.GuildContrib+char.DonateContrib < contrib {
		return ErrLifeSkillContributionMissing
	}
	oldExp, oldMoney, oldBind := char.Experience, char.Money, char.MoneyBind
	oldContrib, oldDonate := char.GuildContrib, char.DonateContrib
	restore := func() {
		char.Experience, char.Money, char.MoneyBind = oldExp, oldMoney, oldBind
		char.GuildContrib, char.DonateContrib = oldContrib, oldDonate
	}
	char.Experience -= exp
	if char.MoneyBind >= price {
		char.MoneyBind -= price
	} else {
		char.Money -= price
	}
	deductLifeSkillContribution(char, contrib)
	if err := s.charRepo.Update(ctx, char); err != nil {
		restore()
		return err
	}
	if err := save(); err != nil {
		restore()
		return errors.Join(err, s.charRepo.Update(ctx, char))
	}
	return nil
}

func (s *Service) Character(ctx context.Context, charID int64) (*domainchar.Character, error) {
	return s.requireCharacter(ctx, charID)
}
