// Chooses the full copy a restore starts from: the newest one made before the wanted moment.
package main

import (
	"fmt"
	"io"
	"path/filepath"
	"strings"
	"time"
)

var momentLayouts = []string{"2006-01-02 15:04:05Z07:00", "2006-01-02 15:04:05Z07", time.RFC3339}

func pickCopy(root, moment string, out io.Writer) error {
	wanted := time.Now()
	if moment = strings.TrimSpace(moment); moment != "" {
		parsed, err := parseMoment(moment)
		if err != nil {
			return err
		}
		wanted = parsed
	}
	a := &archiver{root: root}
	times, err := a.copyTimes()
	if err != nil {
		return err
	}
	for i := len(times) - 1; i >= 0; i-- {
		if times[i].Before(wanted) {
			_, err := fmt.Fprintln(out, filepath.Join(a.copies(), times[i].Format(copyName)+".tar"+encryptedSuffix))
			return err
		}
	}
	return fmt.Errorf("no full copy is older than %s", wanted.Format(time.RFC3339))
}

func parseMoment(text string) (time.Time, error) {
	for _, layout := range momentLayouts {
		if parsed, err := time.Parse(layout, text); err == nil {
			return parsed, nil
		}
	}
	return time.Time{}, fmt.Errorf("%q is not a moment with a time zone, such as 2026-12-23 10:00:00+07", text)
}
