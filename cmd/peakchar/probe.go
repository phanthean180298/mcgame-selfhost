// Measures one feature at a time: the saved rows of a test character are changed, every number of the character and its
// battle pet is computed again and the rows are put back. A line with "NOTHING" is a feature that adds no number.
// If the run is cut off, the rows stay changed: build the characters again.
package main

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"math"
	"reflect"
	"slices"
	"strconv"
	"strings"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
)

var shownFields = []string{"MaxHP", "MaxMP", "MaxSP", "Attack", "MagicAttack", "Defense", "MagicDefense", "Speed"}

type probe struct {
	name        string
	apply, undo func() error
}

func numeric(value interface{}) (float64, bool) {
	v := reflect.ValueOf(value)
	switch {
	case !v.IsValid():
		return 0, false
	case v.CanInt():
		return float64(v.Int()), true
	case v.CanFloat():
		return v.Float(), true
	}
	return 0, false
}

func (w *world) battlePet(ctx context.Context, charID int64) (*domainpet.Pet, error) {
	pets, err := w.pets.GetPetList(ctx, charID)
	if err != nil {
		return nil, err
	}
	for _, pet := range pets {
		if pet.ClientState() == int(domainpet.PetStateBattle) {
			return pet, nil
		}
	}
	return nil, errors.New("no battle pet")
}

func (w *world) allNumbers(ctx context.Context, charID int64) (map[string]float64, error) {
	c, err := w.effective(ctx, charID)
	if err != nil {
		return nil, err
	}
	found := map[string]float64{}
	fields := reflect.ValueOf(c).Elem()
	for i := range fields.NumField() {
		name := fields.Type().Field(i).Name
		if !strings.HasPrefix(name, "Final") && !slices.Contains(shownFields, name) {
			continue
		}
		if value, ok := numeric(fields.Field(i).Interface()); ok {
			found[name] = value
		}
	}
	pet, err := w.battlePet(ctx, charID)
	if err != nil {
		return nil, err
	}
	for key, raw := range pet.Property {
		if value, ok := numeric(raw); ok && strings.HasPrefix(key, "final") {
			found["pet."+strings.TrimPrefix(key, "final")] = value
		}
	}
	return found, nil
}

func difference(full, without map[string]float64) string {
	lines := []string{}
	for _, key := range slices.Sorted(maps.Keys(full)) {
		if gap := full[key] - without[key]; math.Abs(gap) >= 0.005 {
			lines = append(lines, fmt.Sprintf("%s %s", key, strconv.FormatFloat(math.Round(gap*100)/100, 'f', -1, 64)))
		}
	}
	if len(lines) == 0 {
		return "NOTHING"
	}
	return strings.Join(lines, ", ")
}

func (w *world) printProbes(ctx context.Context, p plan) error {
	owned, err := w.characters.FindByAccountID(ctx, p.account)
	if err != nil {
		return err
	}
	for _, c := range owned {
		full, err := w.allNumbers(ctx, c.ID)
		if err != nil {
			return err
		}
		probes, err := w.probes(ctx, c.ID)
		if err != nil {
			return err
		}
		fmt.Println("==", c.Name)
		for _, step := range probes {
			if err := step.apply(); err != nil {
				return errors.Join(fmt.Errorf("%s: %w", step.name, err), step.undo())
			}
			without, err := w.allNumbers(ctx, c.ID)
			if err := errors.Join(err, step.undo()); err != nil {
				return fmt.Errorf("%s: %w", step.name, err)
			}
			fmt.Printf("%s: %s\n", step.name, difference(full, without))
		}
		after, err := w.allNumbers(ctx, c.ID)
		if err != nil {
			return err
		}
		fmt.Println("left over after the run:", difference(full, after))
	}
	return nil
}

func (w *world) itemProbe(ctx context.Context, name string, worn []*domainitem.Item, edit func(*domainitem.Item)) probe {
	save := func(change func(*domainitem.Item)) func() error {
		return func() error {
			for _, it := range worn {
				copied := *it
				copied.Properties = maps.Clone(it.Properties)
				change(&copied)
				if err := w.itemRepo.Update(ctx, &copied); err != nil {
					return err
				}
			}
			return nil
		}
	}
	return probe{name, save(edit), save(func(*domainitem.Item) {})}
}

func (w *world) charProbe(ctx context.Context, name string, charID int64, edit func(*domainchar.Character)) (probe, error) {
	kept, err := w.characters.FindByID(ctx, charID)
	if err != nil {
		return probe{}, err
	}
	original := *kept
	return probe{name, func() error {
		changed := original
		edit(&changed)
		return w.characters.Update(ctx, &changed)
	}, func() error {
		restored := original
		return w.characters.Update(ctx, &restored)
	}}, nil
}

func (w *world) petProbe(ctx context.Context, name string, petID int64, edit func(*domainpet.Pet)) probe {
	load := func() (*domainpet.Pet, error) { return w.petRepo.FindByID(ctx, petID) }
	kept, loadErr := load()
	return probe{name, func() error {
		changed, err := load()
		if err := errors.Join(loadErr, err); err != nil {
			return err
		}
		edit(changed)
		return w.petRepo.Save(ctx, changed)
	}, func() error {
		if loadErr != nil {
			return loadErr
		}
		return w.petRepo.Save(ctx, kept)
	}}
}

func (w *world) petStateProbe(ctx context.Context, name string, petID int64, kept *domainfeature.PetFeatureState) probe {
	put := func(content state) func() error {
		return func() error {
			return w.features.UpsertPetFeatureState(ctx, &domainfeature.PetFeatureState{PetID: petID, FeatureKey: kept.FeatureKey, State: content})
		}
	}
	return probe{name, put(state{}), put(kept.State)}
}
