// Makes the three peak test characters (level 160, features at their highest level) on the accounts peak1 to peak3 and
// prints their computed sheets. Only for these accounts and only while they are signed out: writes go past the cache of
// the running server. "peakchar" prints the sheets, "peakchar -build" makes the characters again from nothing.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"os"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

func main() {
	build := flag.Bool("build", false, "delete the characters of the three test accounts and make them again")
	parts := flag.Bool("parts", false, "show what each feature adds")
	flag.Parse()
	if err := run(context.Background(), *build, *parts); err != nil {
		fmt.Fprintln(os.Stderr, "peakchar:", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, build, parts bool) error {
	w, err := openWorld(ctx, zap.NewNop())
	if err != nil {
		return err
	}
	defer w.db.Close()
	var failures []error
	for _, plan := range plans {
		if build {
			if err := w.build(ctx, plan); err != nil {
				failures = append(failures, fmt.Errorf("%s: %w", plan.name, err))
				continue
			}
		}
		if parts {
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
