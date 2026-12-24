// Shows how much each feature adds: a feature is emptied, the sheet is computed again and the state is put back.
package main

import (
	"context"
	"errors"
	"fmt"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
)

type numbersOf struct {
	hp, attack, magic, defence, speed      int
	critical, defy, enhance, cut, resist   float64
	petHP, petAttack, petDefence, petSpeed int
}

func (w *world) measure(ctx context.Context, charID int64) (numbersOf, error) {
	c, err := w.effective(ctx, charID)
	if err != nil {
		return numbersOf{}, err
	}
	n := numbersOf{c.MaxHP, c.Attack, c.MagicAttack, c.Defense, c.Speed, c.FinalCritical, c.FinalDefy, c.FinalEnhPhyHurt, c.FinalPraDef, c.FinalResiCritical, 0, 0, 0, 0}
	pets, err := w.pets.GetPetList(ctx, charID)
	if err != nil {
		return n, err
	}
	for _, pet := range pets {
		if pet.ClientState() == int(domainpet.PetStateBattle) {
			stats := pet.GetCombatStats()
			n.petHP, n.petAttack, n.petDefence, n.petSpeed = pet.MaxHP, stats["attack"], stats["defense"], stats["speed"]
		}
	}
	return n, nil
}

func (full numbersOf) print(name string, without numbersOf) {
	fmt.Printf("%-18s hp %8d atk %7d mag %7d def %7d spd %6d crit %6.2f defy %5.2f enh %5.2f cut %5.2f resi %6.2f | pet hp %8d atk %7d def %7d spd %6d\n", name,
		full.hp-without.hp, full.attack-without.attack, full.magic-without.magic, full.defence-without.defence, full.speed-without.speed,
		full.critical-without.critical, full.defy-without.defy, full.enhance-without.enhance, full.cut-without.cut, full.resist-without.resist,
		full.petHP-without.petHP, full.petAttack-without.petAttack, full.petDefence-without.petDefence, full.petSpeed-without.petSpeed)
}

func (w *world) printParts(ctx context.Context, p plan) error {
	owned, err := w.characters.FindByAccountID(ctx, p.account)
	if err != nil {
		return err
	}
	for _, c := range owned {
		if err := w.partsOf(ctx, c); err != nil {
			return err
		}
	}
	return nil
}

func (w *world) partsOf(ctx context.Context, c *domainchar.Character) error {
	full, err := w.measure(ctx, c.ID)
	if err != nil {
		return err
	}
	fmt.Println("==", c.Name)
	full.print("all", numbersOf{})
	states, err := w.features.ListCharacterFeatureStates(ctx, c.ID)
	if err != nil {
		return err
	}
	for _, kept := range states {
		empty := &domainfeature.CharacterFeatureState{CharacterID: c.ID, FeatureKey: kept.FeatureKey, State: state{}}
		if err := w.features.UpsertCharacterFeatureState(ctx, empty); err != nil {
			return err
		}
		without, err := w.measure(ctx, c.ID)
		if err := errors.Join(err, w.features.UpsertCharacterFeatureState(ctx, kept)); err != nil {
			return err
		}
		full.print(kept.FeatureKey, without)
	}
	return nil
}
