// Builds one peak character: level, attribute points, dresses and progress first, then gear, skills, features and pets.
package main

import (
	"context"
	"fmt"
	"strconv"

	appchar "mcgame-server/internal/application/character"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/dress"
)

const (
	petPlaces   = 30
	activeKinds = 2
	guardHoly   = 5
	guardBeast  = 30
)

var sharedPassives = []int{3948, 3958, 3967, 3976, 5309, 5319, 3102, 3112}

func (w *world) build(ctx context.Context, p plan) error {
	if err := w.clear(ctx, p.account); err != nil {
		return err
	}
	char, err := w.creator.Create(ctx, &appchar.CreateRequest{AccountID: p.account, Name: p.name, ClassID: p.class, Gender: 1})
	if err != nil {
		return fmt.Errorf("create: %w", err)
	}
	if err := w.raise(ctx, char, p); err != nil {
		return err
	}
	for _, step := range []struct {
		name string
		run  func(context.Context, *domainchar.Character, plan) error
	}{{"gear", w.wearGear}, {"skills", w.learnSkills}, {"features", w.features160}, {"pets", w.givePets}, {"hp", w.fillUp}} {
		if err := step.run(ctx, char, p); err != nil {
			return fmt.Errorf("%s: %w", step.name, err)
		}
	}
	return w.placeHearts(ctx, char.ID, p.lean)
}

func (w *world) raise(ctx context.Context, char *domainchar.Character, p plan) error {
	char.RaiseLevelTo(p.level)
	for char.AttrPoints > 0 && char.AllocateAttribute(p.spend) {
	}
	info := dress.NewInfo()
	for _, row := range w.data.GetAllDresses() {
		info.Book[strconv.Itoa(int(row.ID))] = 1
	}
	text, err := info.Encode()
	if err != nil {
		return err
	}
	char.DressInfo, char.PetMaxNum, char.PetSlots = text, petPlaces, petPlaces
	char.PetGuardData = map[string]interface{}{
		"lvData":  state{"0": guardHoly, "1": guardBeast, "2": guardBeast, "3": guardBeast, "4": guardBeast},
		"petData": state{},
	}
	char.ClassRank = classRankAt(p.level)
	char.RecalculateStats()
	return w.characters.Update(ctx, char)
}

func (w *world) learnSkills(ctx context.Context, char *domainchar.Character, p plan) error {
	wanted := map[string]int{}
	own := "|" + strconv.Itoa(p.class) + "|"
	for _, row := range w.data.GetAllSkills() {
		if row.ReqClass == own && int(row.Kind) <= activeKinds && int(row.Level) >= nearTop && ownerOf(char).skillFault(row) == "" {
			if known := w.data.GetSkill(wanted[row.CodeName]); known == nil || known.Level < row.Level {
				wanted[row.CodeName] = int(row.ID)
			}
		}
	}
	for _, id := range sharedPassives {
		if row := w.data.GetSkill(id); row != nil && ownerOf(char).skillFault(row) == "" {
			wanted[row.CodeName] = id
		}
	}
	learned, err := w.skills.GetAllSkills(ctx, char.ID)
	if err != nil {
		return err
	}
	for _, old := range learned {
		if row := w.data.GetSkill(old.SkillID); row != nil && wanted[row.CodeName] > 0 {
			if err := w.skills.RevokeSkillBySID(ctx, char.ID, old.SkillID); err != nil {
				return err
			}
		}
	}
	for _, id := range wanted {
		if _, err := w.skills.GrantSkillUnchecked(ctx, char.ID, id); err != nil {
			return fmt.Errorf("skill %d: %w", id, err)
		}
	}
	return nil
}

func (w *world) effective(ctx context.Context, charID int64) (*domainchar.Character, error) {
	char, err := w.characters.FindByID(ctx, charID)
	if err != nil {
		return nil, err
	}
	char.RecalculateStats()
	char.ApplyEquipmentBonuses(w.items.AggregateEquipmentStats(ctx, charID))
	return char, nil
}

func (w *world) fillUp(ctx context.Context, char *domainchar.Character, _ plan) error {
	full, err := w.effective(ctx, char.ID)
	if err != nil {
		return err
	}
	return w.characters.UpdateStats(ctx, char.ID, full.MaxHP, full.MaxMP, full.MaxSP)
}
