// Pet guard levels. The holy beast in the middle (place 0) goes to level 5 with the prices of the client's
// PET_GUARD_ADD table, the four war beasts (places 1 to 4) to level 30 with the row of their present level.
// The client sends cost type 2 to pay in tokens and 1 to pay in gold.
package pet

import (
	"context"
	"strconv"

	"mcgame-server/internal/domain/character"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	PetGuardCostTypeGold  = 1
	PetGuardCostTypeToken = 2

	petGuardFirstLevel  = 1
	petGuardHolyMax     = 5
	petGuardWarBeastMax = 30
	petGuardWarBeasts   = 4
	petGuardSameMax     = 3
	petGuardHolyClass   = 10
	petGuardUseLevel    = 50
)

type petGuardHolyLevel struct {
	tokens, gold int
	percent      float64
}

var petGuardHolyLevels = map[int]petGuardHolyLevel{
	1: {75, 7500, 0}, 2: {150, 15000, 3}, 3: {250, 25000, 8}, 4: {380, 38000, 15}, 5: {0, 0, 25},
}

type PetGuardUpgradeResult struct {
	Payload  map[string]interface{}
	Currency string
	Balance  int64
	Spent    int64
}

func (s *Service) petGuardPrice(sid, level int) (tokens, gold int, err error) {
	if sid == 0 {
		if level >= petGuardHolyMax {
			return 0, 0, pkgerrors.ErrInvalidInput
		}
		return petGuardHolyLevels[level].tokens, petGuardHolyLevels[level].gold, nil
	}
	if level >= petGuardWarBeastMax {
		return 0, 0, pkgerrors.ErrInvalidInput
	}
	if s.gameDataManager == nil {
		return 0, 0, pkgerrors.ErrSystemError
	}
	row := s.gameDataManager.FindPetGuardByLevSid(level, sid)
	if row == nil {
		return 0, 0, pkgerrors.ErrNotFound
	}
	return int(row.Num), int(row.Gold), nil
}

func (s *Service) UpgradePetGuardSid(ctx context.Context, charID int64, sid int, costType int) (*PetGuardUpgradeResult, error) {
	if sid < 0 || sid > petGuardWarBeasts {
		return nil, pkgerrors.ErrInvalidInput
	}
	char, state, err := s.loadPetGuardCharacterState(ctx, charID)
	if err != nil {
		return nil, err
	}
	sidKey := strconv.Itoa(sid)
	tokens, gold, err := s.petGuardPrice(sid, state.LvData[sidKey])
	if err != nil {
		return nil, err
	}
	result, err := payPetGuard(char, sid, costType, tokens, gold)
	if err != nil {
		return nil, err
	}

	state.LvData[sidKey]++
	char.PetGuardData = state.toStoredData()
	if err := s.charRepo.Update(ctx, char); err != nil {
		return nil, err
	}
	result.Payload = state.toPayload()

	s.logger.Info("Pet guard upgraded",
		zap.Int64("character_id", charID),
		zap.Int("sid", sid),
		zap.Int("new_level", state.LvData[sidKey]),
		zap.String("currency", result.Currency),
		zap.Int64("spent", result.Spent))
	return result, nil
}

func payPetGuard(char *character.Character, sid, costType, tokens, gold int) (*PetGuardUpgradeResult, error) {
	switch costType {
	case PetGuardCostTypeGold:
		if gold <= 0 {
			return nil, pkgerrors.ErrInvalidInput
		}
		if char.Gold < int64(gold) {
			return nil, pkgerrors.ErrInsufficientFunds
		}
		char.Gold -= int64(gold)
		return &PetGuardUpgradeResult{Currency: "gold", Balance: char.Gold, Spent: int64(gold)}, nil
	case PetGuardCostTypeToken:
		if tokens <= 0 {
			return nil, pkgerrors.ErrInvalidInput
		}
		currency, key := character.CurrencyPetGuardIn, "petguardin"
		if sid == 0 {
			currency, key = character.CurrencyPetGuardOut, "petguardout"
		}
		if char.DeductCurrency(currency, tokens) != nil {
			return nil, pkgerrors.ErrInsufficientFunds
		}
		left := char.PetGuardIn
		if sid == 0 {
			left = char.PetGuardOut
		}
		return &PetGuardUpgradeResult{Currency: key, Balance: int64(left), Spent: int64(tokens)}, nil
	}
	return nil, pkgerrors.ErrInvalidInput
}
