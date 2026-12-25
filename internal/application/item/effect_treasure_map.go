// Treasure maps. Using an unidentified map turns it into the identified one, and that one is opened on the spot: the
// owner decided on 2026-12-25 that nobody has to travel to the place. The prizes and their shares are the original
// drop table of the dig spot (NPC 138, plan 5-2), so they are changed in data_tbl_plan. How many prizes a map gives is
// ours, in treasureMaps. The owner approved the prizes on 2026-12-25; treasureOpen = false closes the maps. Free places
// for the most a map can give are asked for before the draw, so a refused map never tells what it holds. A quality of
// 1, 6, 11 or 16 is level 1 to 4 of a material, a colour for equipment, and ten times the growth of a pet.
package item

import (
	"context"
	"math"
	"fmt"
	"math/rand"
	"strings"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	treasurePlan       = "5-2"
	treasureRareShare  = 0.001
	treasureItemTable  = 29
	treasureEquipTable = 19
	treasurePetTable   = 12
	petGrowthScale     = 10

	treasureNotOpen  = UseRefusal("Kho báu chưa mở, hãy giữ bản đồ lại.")
	treasureNeedsBag = "Cần %d ô trống trong túi để mở kho báu."
	treasureNeedsPet = "Cần %d chỗ trống cho pet để mở kho báu."
	treasureNews     = "Chúc mừng %s trong lúc đào kho báu đã may mắn nhận được %s %d cái."
)

var treasureOpen = true

type treasureMap struct {
	identified int
	prizes     int
}

type treasurePets interface {
	exactQualityPets
	HasPetCapacity(ctx context.Context, charID int64, incomingPets int) (bool, error)
}

var treasureMaps = map[int]treasureMap{
	41:   {identified: 3388},
	42:   {identified: 3389},
	3388: {prizes: 1},
	3389: {prizes: 3},
}

func (s *Service) SetTreasureNews(tell func(words string)) { s.treasureNews = tell }

func (s *Service) useTreasureMap(ctx context.Context, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	chart := treasureMaps[int(tpl.ID)]
	if chart.identified > 0 {
		return s.grantSpecs(ctx, char.ID, []bagRewardSpec{{
			TemplateID: chart.identified, ItemType: domainitem.ItemTypeConsumable, Count: 1, IsBound: it.IsBound,
		}})
	}
	if !treasureOpen {
		return nil, treasureNotOpen
	}
	if s.gameDataRec == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	return s.openTreasure(ctx, char, it.IsBound, chart.prizes, treasurePool(s.gameDataRec.PlansOf(treasurePlan)), rand.Float64)
}

func treasurePool(rows []*models.PlanTemplate) []*models.PlanTemplate {
	pool := make([]*models.PlanTemplate, 0, len(rows))
	for _, row := range rows {
		retired := int(row.Ti) == treasureItemTable && domainitem.IsRetired(int(row.Ii), domainitem.ItemTypeConsumable)
		if row.R > 0 && row.N >= 1 && !retired {
			pool = append(pool, row)
		}
	}
	return pool
}

func drawTreasure(pool []*models.PlanTemplate, roll float64) *models.PlanTemplate {
	total := 0.0
	for _, row := range pool {
		total += row.R
	}
	at := roll * total
	for _, row := range pool {
		if at -= row.R; at < 0 {
			return row
		}
	}
	return pool[len(pool)-1]
}

func (s *Service) openTreasure(ctx context.Context, char *character.Character, locked bool, prizes int, pool []*models.PlanTemplate, roll func() float64) (*ItemEffectResult, error) {
	pets, ok := s.petService.(treasurePets)
	if len(pool) == 0 || !ok {
		return nil, pkgerrors.ErrCannotUseItem
	}
	if err := s.roomForTreasure(ctx, char.ID, prizes, pets); err != nil {
		return nil, err
	}
	result := NewEffectResult()
	won := make([]string, 0, prizes)
	for range prizes {
		row := drawTreasure(pool, roll())
		if err := s.giveTreasure(ctx, char.ID, row, locked || row.B == 1, pets, result); err != nil {
			if len(won) == 0 {
				return nil, err
			}
			s.logger.Error("Treasure map: prize not given", zap.Int64("character_id", char.ID), zap.Int64("plan_id", row.ID), zap.Error(err))
			continue
		}
		name := s.treasureName(row)
		won = append(won, fmt.Sprintf("%s x%d", name, int(row.N)))
		s.logger.Info("Treasure map: prize", zap.Int64("character_id", char.ID), zap.Int64("plan_id", row.ID), zap.String("prize", name))
		if row.R <= treasureRareShare && s.treasureNews != nil {
			s.treasureNews(fmt.Sprintf(treasureNews, char.Name, name, int(row.N)))
		}
	}
	result.Message = "Kho báu: " + strings.Join(won, ", ")
	return result, nil
}

func (s *Service) roomForTreasure(ctx context.Context, charID int64, prizes int, pets treasurePets) error {
	free, err := s.GetBagRemainingSlots(ctx, charID)
	if err != nil {
		return err
	}
	if free < prizes {
		return UseRefusal(fmt.Sprintf(treasureNeedsBag, prizes))
	}
	hasRoom, err := pets.HasPetCapacity(ctx, charID, prizes)
	if err != nil {
		return err
	}
	if !hasRoom {
		return UseRefusal(fmt.Sprintf(treasureNeedsPet, prizes))
	}
	return nil
}

func (s *Service) giveTreasure(ctx context.Context, charID int64, row *models.PlanTemplate, locked bool, pets treasurePets, result *ItemEffectResult) error {
	if int(row.Ti) == treasurePetTable {
		given, err := pets.ContractPetsWithAwardQuality(domainpet.FromItem(ctx, locked), charID, []int{int(row.Ii)}, row.Q/petGrowthScale)
		if err != nil {
			return err
		}
		result.Pets = append(result.Pets, given...)
		return nil
	}
	won, err := s.grantSpecs(ctx, charID, []bagRewardSpec{s.treasureSpec(row, locked)})
	if err != nil {
		return err
	}
	result.GrantedItems = append(result.GrantedItems, won.GrantedItems...)
	return nil
}

func (s *Service) treasureSpec(row *models.PlanTemplate, locked bool) bagRewardSpec {
	id, quality := int(row.Ii), int(math.Ceil(row.Q))
	spec := bagRewardSpec{TemplateID: id, ItemType: domainitem.ItemTypeConsumable, Count: int(row.N), IsBound: locked, ColorCode: s.MaterialColor(id, quality)}
	if int(row.Ti) == treasureEquipTable {
		spec.ItemType, spec.ColorCode, spec.Quality = domainitem.ItemTypeEquipment, domainitem.EquipmentColorCodeFromQuality(quality), quality
	}
	return spec
}

func (s *Service) treasureName(row *models.PlanTemplate) string {
	id := int(row.Ii)
	switch int(row.Ti) {
	case treasurePetTable:
		if creature := s.gameDataRec.GetCreature(id); creature != nil {
			return creature.Name
		}
	case treasureEquipTable:
		if equipment := s.gameDataRec.GetEquipment(id); equipment != nil {
			return equipment.Name
		}
	default:
		if tpl := s.gameDataRec.GetItem(id); tpl != nil && row.Q > 0 {
			return fmt.Sprintf("%s cấp %d", tpl.Name, s.MaterialColor(id, int(math.Ceil(row.Q)))+1)
		} else if tpl != nil {
			return tpl.Name
		}
	}
	return fmt.Sprintf("Vật phẩm %d", id)
}
