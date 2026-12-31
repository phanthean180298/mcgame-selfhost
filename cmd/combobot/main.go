// Tries the element chain of the Marksman on the running local server, without a browser, as the client does over RTMP.
// An archer (peak2) shoots a healer (peak3) in duels. Every cast is held against the approved rule, written again in rule.go
// so that a fault of the server is not repeated by its own code: what waits, what sign is shown, what the blow is worth.
// Nobody but these two accounts is touched. The archer flees at the end, so nobody dies and both get full health back.
// "combobot -plan marks,random,long,arrows,loops,expire,keep,channel -log file" plays; the log holds one line of JSON for each cast.
package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"strings"
)

func main() {
	plan := flag.String("plan", "marks", "marks, random, long, arrows, loops, expire, keep, channel or wild, several separated by commas")
	path := flag.String("log", "bin/combobot.jsonl", "file for the casts")
	heal := flag.Int("heal", 0, "healing skill of the healer")
	fights := flag.Int("fights", 1, "how often each plan is played")
	make := flag.Bool("make", false, "make the two plain characters")
	unmake := flag.Bool("unmake", false, "delete the two plain characters")
	pair := flag.String("pair", "peak2:176,peak3:177", "archer and target, as account and character number")
	raw := flag.Bool("raw", false, "print what the server answers")
	flag.Parse()
	var err error
	if *make || *unmake {
		err = setup(context.Background(), *make)
	} else {
		err = run(strings.Split(*plan, ","), *pair, *path, *heal, *fights, *raw)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "combobot:", err)
		os.Exit(1)
	}
}

func run(plans []string, pair, path string, heal, fights int, raw bool) error {
	file, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	defer file.Close()
	d := &duel{heal: heal, out: json.NewEncoder(file), rule: &chain{}, played: map[string]bool{}}
	var archerAccount, healerAccount string
	who := strings.NewReplacer(":", " ", ",", " ").Replace(pair)
	if _, err := fmt.Sscan(who, &archerAccount, &d.archerID, &healerAccount, &d.healerID); err != nil {
		return fmt.Errorf("pair %q: %w", pair, err)
	}
	if d.archer, err = enter(archerAccount, int64(d.archerID), raw); err != nil {
		return fmt.Errorf("archer: %w", err)
	}
	defer d.archer.close()
	if d.healer, err = enter(healerAccount, int64(d.healerID), raw); err != nil {
		return fmt.Errorf("target: %w", err)
	}
	defer d.healer.close()
	defer d.report()
	for _, name := range plans {
		play, known := plays[name]
		if !known {
			return fmt.Errorf("no plan %q", name)
		}
		for i := range fights {
			d.name = fmt.Sprintf("%s-%d", name, i+1)
			if err := play(d); err != nil {
				return fmt.Errorf("%s: %w", d.name, err)
			}
		}
	}
	return nil
}
