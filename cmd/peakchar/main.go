// Makes the three peak test characters (level 160, features at their highest level) on the accounts peak1 to peak3 and
// prints their computed sheets. Only for these accounts and only while they are signed out: writes go past the cache of
// the running server. "peakchar" prints the sheets, "peakchar -build" makes the characters again from nothing, "peakchar -birth" gives their pets the skills they are born with, "peakchar -fight" fights the great bosses, "peakchar -duel" each other, "peakchar -bosses" lists what every boss can use in a fight. "-set 120" does the same with the level 120 characters of plan120.go.
// "peakchar -check 175,777" reads any character against the rules of the original game (rules.go).
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"os"
	"slices"
	"strings"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

func main() {
	build := flag.Bool("build", false, "delete the characters of the three test accounts and make them again")
	parts := flag.Bool("parts", false, "show what each feature adds")
	fight := flag.Bool("fight", false, "fight Mehdi, Rada and floor 11 of the Endless Corridor, alone and together")
	duel := flag.Bool("duel", false, "fight the peak characters against each other")
	birth := flag.Bool("birth", false, "give the pets of the peak characters the skills they were born without")
	only := flag.String("only", "", "fight with or repair these characters only, names separated by commas")
	set := flag.Int("set", peakLevel, "which characters: 160 or 120")
	bosses := flag.Bool("bosses", false, "list the skills of every boss as the server reads them")
	check := flag.String("check", "", "read these characters against the rules of the original, numbers separated by commas")
	flag.Parse()
	if *set == levelOf120 {
		plans = plans120
	} else if *set != peakLevel {
		fmt.Fprintln(os.Stderr, "peakchar: no such set")
		os.Exit(1)
	}
	if err := run(context.Background(), options{*build, *parts, *fight, *duel, *birth, *bosses, *only, *check}); err != nil {
		fmt.Fprintln(os.Stderr, "peakchar:", err)
		os.Exit(1)
	}
}

type options struct {
	build, parts, fight, duel, birth, bosses bool
	only, check                              string
}

func run(ctx context.Context, o options) error {
	w, err := openWorld(ctx, zap.NewNop())
	if err != nil {
		return err
	}
	defer w.db.Close()
	if o.check != "" {
		return w.checkAll(ctx, o.check)
	}
	if o.bosses {
		return w.listBossSkills()
	}
	if o.duel {
		return w.duelAll(ctx)
	}
	if o.fight {
		return w.fightAll(ctx, o.only)
	}
	var failures []error
	for _, plan := range plans {
		if o.birth {
			if o.only == "" || slices.Contains(strings.Split(o.only, ","), plan.name) {
				failures = append(failures, w.repairBirthSkills(ctx, plan))
			}
			continue
		}
		if o.build {
			if err := w.build(ctx, plan); err != nil {
				failures = append(failures, fmt.Errorf("%s: %w", plan.name, err))
				continue
			}
		}
		if o.parts {
			if err := w.printProbes(ctx, plan); err != nil {
				failures = append(failures, fmt.Errorf("%s: %w", plan.name, err))
			}
			continue
		}
		if err := w.printSheet(ctx, plan); err != nil {
			failures = append(failures, fmt.Errorf("%s: %w", plan.name, err))
		}
	}
	return errors.Join(failures...)
}

func (w *world) clear(ctx context.Context, account uuid.UUID) error {
	old, err := w.characters.FindByAccountID(ctx, account)
	if err != nil {
		return err
	}
	for _, character := range old {
		if err := w.creator.Delete(ctx, account, character.ID); err != nil {
			return fmt.Errorf("delete %s: %w", character.Name, err)
		}
	}
	return nil
}
