// One bot that tries fishing, herbs, gloves, planting and the manor on the local server, as the Flash client does.
// It uses its own character (botName) on the test account client3 and touches no other character.
// "materialbot -setup -map 2" makes that character again while it is signed out; "materialbot -part gather|glove|farm|harvest|manor|enter" plays.
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"time"
)

const (
	botAccount = "client3"
	botName    = "BotNguyenLieu"
	address    = "127.0.0.1:1935"
)

func main() {
	setup := flag.Bool("setup", false, "make the test character again")
	mapID := flag.Int("map", 2, "map the new character starts on")
	part := flag.String("part", "", "gather, glove, farm, harvest, manor or enter")
	id := flag.Int64("id", 0, "character that plays")
	wear := flag.Int64("wear", 0, "item to put on before the part")
	flag.Parse()
	if err := run(context.Background(), *setup, *mapID, *part, *id, *wear); err != nil {
		fmt.Fprintln(os.Stderr, "materialbot:", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, setup bool, mapID int, part string, id, wear int64) error {
	if setup {
		return makeCharacter(ctx, mapID)
	}
	steps, ok := parts[part]
	if !ok || id <= 0 {
		return fmt.Errorf("-part and -id are needed")
	}
	b, err := enter(id)
	if err != nil {
		return err
	}
	defer b.close()
	if wear > 0 {
		steps = append([]step{{"equipOn", []any{float64(wear), -1.0}, short}}, steps...)
	}
	for _, s := range steps {
		fmt.Printf("\n>> %s %v\n", s.method, s.args)
		if err := b.call(s.method, s.args...); err != nil {
			return err
		}
		time.Sleep(s.wait)
	}
	return nil
}
