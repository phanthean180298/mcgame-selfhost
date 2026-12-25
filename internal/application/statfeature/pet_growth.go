// Pet handbook and soul contract. Handbook entries are opened with natural energy or gold and help the pet in battle.
// Contract stones raise four levels up to 50 that add a percentage to the evolved pet in battle, more for a hunter's.
// Each try gives 20 experience. The original can double or triple it, but its odds are unknown, so it never does here.
package statfeature

import (
	"context"
	"errors"
	"strconv"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"
)

const (
	ContractStoneID    = 4979
	ContractStoneGold  = 1
	contractExpPerTry  = 20
	contractMaxLevel   = 50
	contractExpSuffix  = "Exp"
	contractExtraClass = 5
	handbookGoldRate   = 5
)

var (
	contractNames = map[int]string{1: "hp", 2: "speed", 3: "physics", 4: "magic"}

	seriesBonuses = map[int][][2]float64{
		1: {{5, 480}, {13, 1}, {11, 240}},
		2: {{13, 1}, {4, 600}, {11, 240}},
		3: {{32, 1}, {5, 480}, {1, 2400}},
		4: {{11, 240}, {1, 2400}, {58, 1}},
		5: {{58, 1}, {1, 2400}, {11, 240}},
		6: {{58, 1}, {32, 1}, {1, 2400}},
		7: {{13, 2}, {5, 480}, {4, 600}},
		8: {{32, 2}, {5, 480}, {4, 600}},
	}

	ErrGrowthDone    = errors.New("nothing left to raise")
	ErrGrowthUnknown = errors.New("unknown handbook entry or contract")
)

type ClassFinder interface {
	FindByID(ctx context.Context, id int64) (*domainchar.Character, error)
}

func (s *Service) SetClassFinder(finder ClassFinder) {
	s.classes = finder
}

func (s *Service) classOf(ctx context.Context, charID int64) int {
	if s.classes == nil {
		return 0
	}
	char, err := s.classes.FindByID(ctx, charID)
	if err != nil || char == nil {
		return 0
	}
	return char.ClassID
}

type ContractStep struct {
	Name   string
	Level  int
	Exp    int
	Stones int
	need   int
}

func (s *Service) growthState(ctx context.Context, charID int64, feature string) (map[string]interface{}, error) {
	_, states, err := s.loadCharacterState(ctx, charID)
	if err != nil {
		return nil, err
	}
	if state := cloneMap(states[feature]); state != nil {
		return state, nil
	}
	return map[string]interface{}{}, nil
}

func (s *Service) Contract(ctx context.Context, charID int64, kind int) (ContractStep, error) {
	name, ok := contractNames[kind]
	if !ok {
		return ContractStep{}, ErrGrowthUnknown
	}
	state, err := s.growthState(ctx, charID, domainfeature.FeatureContractPet)
	if err != nil {
		return ContractStep{}, err
	}
	step := ContractStep{Name: name}
	step.Level, _ = intValue(state[name])
	step.Exp, _ = intValue(state[name+contractExpSuffix])
	return s.nextContract(step)
}

func (s *Service) nextContract(step ContractStep) (ContractStep, error) {
	if step.Level >= contractMaxLevel {
		return step, ErrGrowthDone
	}
	row := s.gameDataManager.GetPetContract(step.Level + 1)
	if row == nil {
		return step, ErrGrowthUnknown
	}
	step.Stones, step.need = int(row.ReqNum), int(row.ReqExp)
	return step, nil
}

func (s *Service) RaiseContract(step ContractStep) (ContractStep, error) {
	step.Exp += contractExpPerTry
	if step.Exp >= step.need {
		step.Exp -= step.need
		step.Level++
	}
	return s.nextContract(step)
}

func (s *Service) SaveContract(ctx context.Context, charID int64, step ContractStep) error {
	state, err := s.growthState(ctx, charID, domainfeature.FeatureContractPet)
	if err != nil {
		return err
	}
	state[step.Name], state[step.Name+contractExpSuffix] = step.Level, step.Exp
	return s.repo.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{
		CharacterID: charID, FeatureKey: domainfeature.FeatureContractPet, State: state,
	})
}

func (s *Service) ContractBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses {
	bonuses := domainpet.NewSkillStatBonuses()
	if s == nil || s.gameDataManager == nil {
		return bonuses
	}
	state, err := s.growthState(ctx, charID, domainfeature.FeatureContractPet)
	if err != nil || len(state) == 0 {
		return bonuses
	}
	s.applyContractBonus(&bonuses, s.classOf(ctx, charID), state)
	return bonuses
}

func (s *Service) applyContractBonus(bonuses *domainpet.SkillStatBonuses, class int, state map[string]interface{}) {
	for kind, name := range contractNames {
		level, _ := intValue(state[name])
		row := s.gameDataManager.GetPetContract(min(level, contractMaxLevel))
		if level <= 0 || row == nil {
			continue
		}
		props := [4]float64{row.Prop1, row.Prop2, row.Prop3, row.Prop4}
		values := [4]float64{row.PropNum1, row.PropNum2, row.PropNum3, row.PropNum4}
		extra := [4]float64{row.ExtraNum1, row.ExtraNum2, row.ExtraNum3, row.ExtraNum4}
		value := values[kind-1]
		if class == contractExtraClass {
			value += extra[kind-1]
		}
		bonuses.AddScaled(int(props[kind-1]), value)
	}
}

func (s *Service) HandbookEntry(id int) *models.CreatureHandbookTemplate {
	if s == nil || s.gameDataManager == nil {
		return nil
	}
	for _, entry := range s.gameDataManager.GetAllCreatureHandbooks() {
		if entry.GetID() == id {
			return entry
		}
	}
	return nil
}

func handbookProgress(state map[string]interface{}, id int) (int, bool) {
	entry := stateValueAsMap(state, strconv.Itoa(id))
	filled, _ := intValue(entry["activedNum"])
	active, _ := entry["actived"].(bool)
	return filled, active
}

func (s *Service) HandbookState(ctx context.Context, charID int64) (map[string]interface{}, error) {
	return s.growthState(ctx, charID, domainfeature.FeatureActivePet)
}

func (s *Service) HandbookLeft(ctx context.Context, charID int64, id int) (int, error) {
	entry := s.HandbookEntry(id)
	if entry == nil || entry.ActiveNum1 <= 0 {
		return 0, ErrGrowthUnknown
	}
	state, err := s.growthState(ctx, charID, domainfeature.FeatureActivePet)
	if err != nil {
		return 0, err
	}
	filled, active := handbookProgress(state, id)
	if active || filled >= int(entry.ActiveNum1) {
		return 0, ErrGrowthDone
	}
	return int(entry.ActiveNum1) - filled, nil
}

func HandbookGold(left int) int64 {
	return int64((left + handbookGoldRate - 1) / handbookGoldRate)
}

func (s *Service) HandbookActive(ctx context.Context, charID int64, id int) bool {
	state, err := s.growthState(ctx, charID, domainfeature.FeatureActivePet)
	if err != nil {
		return false
	}
	_, active := handbookProgress(state, id)
	return active
}

func (s *Service) FillHandbook(ctx context.Context, charID int64, id, points int) (map[string]interface{}, error) {
	entry := s.HandbookEntry(id)
	if entry == nil || points <= 0 {
		return nil, ErrGrowthUnknown
	}
	state, err := s.growthState(ctx, charID, domainfeature.FeatureActivePet)
	if err != nil {
		return nil, err
	}
	filled, _ := handbookProgress(state, id)
	filled = min(filled+points, int(entry.ActiveNum1))
	progress := map[string]interface{}{"pid": id, "activedNum": filled, "actived": filled >= int(entry.ActiveNum1)}
	state[strconv.Itoa(id)] = progress
	return progress, s.repo.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{
		CharacterID: charID, FeatureKey: domainfeature.FeatureActivePet, State: state,
	})
}

func (s *Service) HandbookBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses {
	bonuses := domainpet.NewSkillStatBonuses()
	if s == nil || s.gameDataManager == nil {
		return bonuses
	}
	state, err := s.growthState(ctx, charID, domainfeature.FeatureActivePet)
	if err != nil || len(state) == 0 {
		return bonuses
	}
	complete := map[int]bool{}
	for _, entry := range s.gameDataManager.GetAllCreatureHandbooks() {
		series := int(entry.ClassID)
		_, active := handbookProgress(state, entry.GetID())
		soFar, seen := complete[series]
		complete[series] = active && (soFar || !seen)
		if !active {
			continue
		}
		applyPetSkillBonus(&bonuses, int(entry.PropType), entry.PropNum)
	}
	for series, props := range seriesBonuses {
		if !complete[series] {
			continue
		}
		for _, prop := range props {
			applyPetSkillBonus(&bonuses, int(prop[0]), prop[1])
		}
	}
	return bonuses
}

func (s *Service) EvolutionOf(ctx context.Context, charID int64, templateID int) int {
	if s == nil || s.gameDataManager == nil {
		return 0
	}
	for _, entry := range s.gameDataManager.GetAllCreatureHandbooks() {
		if int(entry.RelateID) == templateID && entry.EvolutionID > 0 && s.HandbookActive(ctx, charID, entry.GetID()) {
			return int(entry.EvolutionID)
		}
	}
	return 0
}
