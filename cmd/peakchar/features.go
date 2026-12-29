// Features of a peak character, written in the shapes the stat code reads. Places with a free choice take the
// attack property of the class first. Not given: the daily VIP buff, titles, Kỳ Linh
// and the mount, which the original opens only after a rebirth.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"

	"mcgame-server/internal/application/heiyaoshi"
	domainchar "mcgame-server/internal/domain/character"
	domainfeature "mcgame-server/internal/domain/statfeature"
)

type state = map[string]interface{}

const (
	peakAwakening = 77
	peakSoul      = 100
	peakPractice  = 30
	peakContract  = 50
	peakImprint   = 10
)

var (
	practiceNames = []string{"def", "magicDef", "peoAttack", "peoSpeed", "petDef", "petMagicDef", "petAttack", "petSpeed"}
)

func count(from, to int, value func(int) interface{}) state {
	filled := state{}
	for i := from; i <= to; i++ {
		filled[strconv.Itoa(i)] = value(i)
	}
	return filled
}

func same(value interface{}) func(int) interface{} {
	return func(int) interface{} { return value }
}

func (w *world) features160(ctx context.Context, char *domainchar.Character, p plan) error {
	physical := p.attack == propAttack
	pick := func(phys, magic int) int {
		if physical {
			return phys
		}
		return magic
	}
	medal := func(id int) interface{} {
		id = w.medalAt(id, p.level)
		return state{"i": id, "t": id, "n": 1}
	}
	crystals := make([]interface{}, 0, 16)
	for i := range 16 {
		crystals = append(crystals, state{"index": i, "a": 1, "lv": 9, "l": 1000, "max": 1000, "s": 0})
	}
	practice := state{}
	for _, name := range practiceNames {
		practice[name] = peakPractice
	}
	states := map[string]state{
		domainfeature.FeatureWarSprite: {
			"wObj": count(1, 8, func(i int) interface{} { return 1010 + 100*i }),
			"bObj": count(1, 8, func(i int) interface{} { return 2010 + 100*i }),
		},
		domainfeature.FeatureStars:         count(1, 12, same(state{"level": starsAt(p.level), "addition": 5})),
		domainfeature.FeatureMagicCrystal:  {"crystals": crystals},
		domainfeature.FeatureExplorerMedal: {"info": "100|0|0"},
		domainfeature.FeaturePraBuff:       practice,
		domainfeature.FeatureContractPet:   {"hp": peakContract, "speed": peakContract, "physics": peakContract, "magic": peakContract},
		domainfeature.FeatureMedal: {
			"exp": 0,
			"bag": state{
				"2001": medal(pick(327, 338)), "2002": medal(349), "2003": medal(426), "2004": medal(316), "2005": medal(p.leaning(404, 459, 404)),
				"1001": medal(165), "1002": medal(11), "1003": medal(110), "1004": medal(44), "1005": medal(121),
			},
			"charBuff": state{"t": w.medalAt(pick(521, 531), p.level)}, "petBuff": state{"t": w.medalAt(p.leaning(215, 245, 255), p.level)},
		},
		domainfeature.FeaturePRS:             {"tid": 50, "actArr": count(1, 22, func(i int) interface{} { return i })},
		domainfeature.FeatureMysteryTreasure: {"mysBook": w.mysteries()},
		domainfeature.FeatureActivePet:       w.handbook(),
		domainfeature.FeaturePetTalent:       w.talents(p),
		domainfeature.FeatureDecoHole:        {"positions": decoHoles(p.attack)},
		domainfeature.FeatureStoneSeal:       {"stone": seals(p.attack)},
		domainfeature.FeatureFairy:           {"fairy": w.fairy(p.attack)},
		domainfeature.FeatureHeiyaoshi:       {"lastActFigure": heiyaoshi.MaxFigure + 1},
	}
	for key, value := range states {
		if err := refuse(ownerOf(char).featureFault(key)); err != nil {
			return err
		}
		if err := w.features.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{CharacterID: char.ID, FeatureKey: key, State: value}); err != nil {
			return fmt.Errorf("feature %s: %w", key, err)
		}
	}
	if err := w.features.UpsertCharacterSoulProgression(ctx, char.ID, peakSoul, 0); err != nil {
		return err
	}
	if _, err := w.carving.LoadPanel(ctx, char.ID); err != nil {
		return fmt.Errorf("heiyaoshi: %w", err)
	}
	if err := w.progress.UpsertCharacterAwakenProgression(ctx, char.ID, w.awakeningAt(p.level), 0, 0); err != nil {
		return err
	}
	return w.imprintBook(ctx, char.ID)
}

func (w *world) imprintBook(ctx context.Context, charID int64) error {
	book, err := json.Marshal(state{"pages": count(1, 8, same(peakImprint)), "day": "", "bought": [4]int{}})
	if err != nil {
		return err
	}
	saved, err := w.activities.Save(ctx, charID, "imprint_book", 0, book)
	if err == nil && !saved {
		err = fmt.Errorf("imprint book not saved")
	}
	return err
}
