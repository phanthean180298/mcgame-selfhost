// Open-sourced by BaoLT

// Catching a creature. The original formula is unknown, so the rate is this server's own: it rises
// with the lost health of the creature. Every point of a trap adds one percentage point and a bait
// multiplies the rate by its percent, up to the limit.
// The column "catchable" is the difficulty the original shows ("Độ khó bắt pet"), 1 to 12, and 0 means never. The
// original weighs it against the catch points of the player, by a rule that is not known. Here the rate is divided by
// the difficulty that the points leave over, so difficulty 1 keeps the plain rate. For a quest the automatic player
// hunts for, every difficulty can be caught without fail.

package combat

import (
	"context"
	"math"
	"math/rand"
	"strconv"

	domaincombat "mcgame-server/internal/domain/combat"

	"go.uber.org/zap"
)

const (
	maxCatchRate  = 95
	sureCatchRate = 100
	easyToCatch   = 1
)

type combatCatchHandler struct {
	service *Service
}

func newCombatCatchHandler(service *Service) domaincombat.CatchHandler {
	return &combatCatchHandler{service: service}
}

func (h *combatCatchHandler) AttemptCatch(actorID string, creatureEntityID int64, creatureLevel int, currentHP int, maxHP int, help domaincombat.CatchHelp) domaincombat.CatchResult {
	if h == nil || h.service == nil || h.service.petService == nil || h.service.charRepo == nil {
		return domaincombat.CatchResult{}
	}

	charID, err := strconv.ParseInt(actorID, 10, 64)
	if err != nil {
		return domaincombat.CatchResult{}
	}

	char, err := h.service.charRepo.FindByID(context.Background(), charID)
	if err != nil || char == nil {
		return domaincombat.CatchResult{}
	}

	gm := h.service.getGameDataManager()
	if gm == nil {
		return domaincombat.CatchResult{}
	}

	creatureTpl := gm.GetCreature(int(creatureEntityID))
	if creatureTpl == nil {
		return domaincombat.CatchResult{}
	}

	baseResult := domaincombat.CatchResult{
		SelfCatch: maxCatchDisplayValue(char.Level),
	}

	wanted := h.service.huntedForQuest(charID, creatureEntityID)
	difficulty := int(creatureTpl.Catchable)
	if difficulty <= 0 {
		return baseResult
	}

	if creatureLevel <= 0 {
		creatureLevel = int(creatureTpl.UseLv)
	}
	if creatureLevel > char.Level+5 && !wanted {
		return baseResult
	}

	hasCapacity, err := h.service.petService.HasPetCapacity(context.Background(), charID, 1)
	if err != nil || !hasCapacity {
		return baseResult
	}

	rate := helpedCatchRate(hardCatchRate(calculateCatchRate(char.Level, creatureLevel, currentHP, maxHP), difficulty, help.Points), help)
	if wanted {
		rate = sureCatchRate
	}
	baseResult.Rate = rate
	if rate <= 0 {
		return baseResult
	}
	if rand.Intn(100) >= rate {
		return baseResult
	}

	petEntity, err := h.service.petService.ContractPet(context.Background(), charID, int(creatureEntityID))
	if err != nil {
		if h.service.logger != nil {
			h.service.logger.Warn("Catch pet contract failed",
				zap.Int64("character_id", charID),
				zap.Int64("creature_id", creatureEntityID),
				zap.Error(err))
		}
		return baseResult
	}

	if h.service.tally != nil {
		h.service.tally.Count(charID, "catch", creatureEntityID, 1)
	}
	baseResult.Success = true
	baseResult.PetID = petEntity.ID
	return baseResult
}

func (s *Service) huntedForQuest(charID, creatureID int64) bool {
	if s.questService == nil {
		return false
	}
	wish, ok := s.questService.AutoCatchWish(context.Background(), charID)
	return ok && int64(wish.CreatureID) == creatureID
}

func calculateCatchRate(characterLevel int, creatureLevel int, currentHP int, maxHP int) int {
	if maxHP <= 0 {
		return 0
	}

	hpRatio := float64(currentHP) / float64(maxHP)
	if hpRatio < 0 {
		hpRatio = 0
	}
	if hpRatio > 1 {
		hpRatio = 1
	}

	missingHPRatio := 1 - hpRatio
	baseRate := 20 + int(math.Round(missingHPRatio*65))

	levelDelta := characterLevel - creatureLevel
	switch {
	case levelDelta >= 0:
		baseRate += minCatchRateBonus(levelDelta)
	default:
		baseRate -= minCatchRateBonus(-levelDelta) * 2
	}

	if baseRate < 5 {
		return 5
	}
	if baseRate > maxCatchRate {
		return maxCatchRate
	}
	return baseRate
}

func hardCatchRate(rate, difficulty int, points float64) int {
	if rate <= 0 {
		return rate
	}
	left := max(easyToCatch, float64(difficulty)-points)
	return max(1, int(math.Round(float64(rate)/left)))
}

func helpedCatchRate(rate int, help domaincombat.CatchHelp) int {
	if rate <= 0 {
		return rate
	}
	helped := (float64(rate) + help.Points) * (1 + help.Percent/percentBase)
	return min(maxCatchRate, int(math.Round(helped)))
}

func minCatchRateBonus(delta int) int {
	if delta <= 0 {
		return 0
	}
	if delta > 5 {
		return 5
	}
	return delta
}

func maxCatchDisplayValue(level int) int {
	if level <= 0 {
		return 1
	}
	return level
}
