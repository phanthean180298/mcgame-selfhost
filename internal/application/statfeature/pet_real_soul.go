// Open-sourced by BaoLT

// Real-soul bonuses for the battle pet: every soul tree level up to the reached one
// adds up, and so does every divine form that is active and not expired, as the
// client's panel sums them. Shares are stored as hundredths of a percent.
package statfeature

import (
	"context"
	"time"

	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
)

const shareScale = 10000

var (
	wholePetProps  = map[int]bool{1: true, 4: true, 5: true, 6: true, 7: true, 11: true}
	pointsPetProps = map[int]bool{34: true, 59: true, 60: true, 62: true, 63: true}
)

func addPetProps(bonuses *domainpet.SkillStatBonuses, pairs [8][2]float64) {
	for _, pair := range pairs {
		prop, value := int(pair[0]), pair[1]
		if prop <= 0 || value == 0 {
			continue
		}
		switch {
		case wholePetProps[prop]:
		case pointsPetProps[prop]:
			value /= 100
		default:
			value /= shareScale
		}
		bonuses.AddFeatureProp(prop, value)
	}
}

func (s *Service) RealSoulBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses {
	bonuses := domainpet.NewSkillStatBonuses()
	if s == nil || s.gameDataManager == nil {
		return bonuses
	}
	state, err := s.growthState(ctx, charID, domainfeature.FeaturePRS)
	if err != nil {
		return bonuses
	}
	reached, _ := intValue(state["tid"])
	for id := 1; id <= reached; id++ {
		if t := s.gameDataManager.GetPrsTree(id); t != nil {
			addPetProps(&bonuses, [8][2]float64{{t.PT1, t.PN1}, {t.PT2, t.PN2}, {t.PT3, t.PN3}, {t.PT4, t.PN4}, {t.PT5, t.PN5}, {t.PT6, t.PN6}, {t.PT7, t.PN7}, {t.PT8, t.PN8}})
		}
	}
	for _, id := range activeForms(state, time.Now().UnixMilli()) {
		if t := s.gameDataManager.GetPrsShow(id); t != nil {
			addPetProps(&bonuses, [8][2]float64{{t.PT1, t.PN1}, {t.PT2, t.PN2}, {t.PT3, t.PN3}, {t.PT4, t.PN4}, {t.PT5, t.PN5}, {t.PT6, t.PN6}, {t.PT7, t.PN7}, {t.PT8, t.PN8}})
		}
	}
	return bonuses
}

func activeForms(state map[string]interface{}, nowMillis int64) []int {
	forms := make([]int, 0)
	for _, raw := range stateValueAsMap(state, "actArr") {
		if id, ok := intValue(raw); ok {
			forms = append(forms, id)
		}
	}
	for key, raw := range stateValueAsMap(state, "actLimitObj") {
		id, err := strconvAtoi(key)
		expiry, ok := floatValue(raw)
		if err == nil && ok && int64(expiry) > nowMillis {
			forms = append(forms, id)
		}
	}
	return forms
}
