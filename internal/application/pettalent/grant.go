// Open-sourced by BaoLT

// Puts the stone from an opened bag into the talent stone bag. Stones of the starred
// series never come from these bags. Without a property the line is drawn evenly.
package pettalent

import (
	"context"
	"sort"
	"strings"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/gamedata/models"
)

func (s *Service) GrantStone(ctx context.Context, charID int64, spec appitem.StoneSpec) (appitem.GrantedStone, error) {
	lines := map[int]*models.PetTalentTemplate{}
	for _, rec := range s.gameData.GetAllPetTalents() {
		if !isStoneRecord(rec) || int(rec.Lv) != spec.Level || pageOf(int(rec.Sid)) != spec.Color || strings.Contains(rec.Name, starMark) {
			continue
		}
		prop := int(rec.PropType)
		if spec.PropType != 0 && prop != spec.PropType {
			continue
		}
		if best := lines[prop]; best == nil || rec.ID < best.ID {
			lines[prop] = rec
		}
	}
	pool := make([]*models.PetTalentTemplate, 0, len(lines))
	for _, rec := range lines {
		pool = append(pool, rec)
	}
	if len(pool) == 0 {
		return appitem.GrantedStone{}, ErrTalentNotFound
	}
	sort.Slice(pool, func(i, j int) bool { return pool[i].ID < pool[j].ID })
	stone := pool[s.randIntn(len(pool))]
	delta, err := s.AddStoneToBag(ctx, charID, int(stone.ID), 1)
	if err != nil {
		return appitem.GrantedStone{}, err
	}
	return appitem.GrantedStone{Name: stone.Name, Callback: "onMoveStoneBagToBag", Payload: delta}, nil
}
