package petarena

import (
	"testing"

	domainpetarena "mcgame-server/internal/domain/petarena"
)

func TestShownFilm(t *testing.T) {
	film := &domainpetarena.Film{Opening: map[string]interface{}{"guest": false, "cList": "all"}}
	battle := &domainpetarena.ArenaBattle{AttackerID: 1, DefenderID: 2, Film: film}
	cases := []struct {
		name    string
		battle  *domainpetarena.ArenaBattle
		watcher int64
		isShown bool
		isGuest bool
	}{
		{"the attacker stands on the near side", battle, 1, true, false},
		{"the attacked one sees the own team near", battle, 2, true, true},
		{"nobody else may watch", battle, 3, false, false},
		{"a fight without a film", &domainpetarena.ArenaBattle{AttackerID: 1, DefenderID: 2}, 1, false, false},
	}
	for _, test := range cases {
		opening, isShown := shownOpening(test.battle, test.watcher)
		if isShown != test.isShown {
			t.Errorf("%s: shown %v", test.name, isShown)
			continue
		}
		if isShown && (opening["guest"] != test.isGuest || opening["cList"] != "all") {
			t.Errorf("%s: opening %v", test.name, opening)
		}
	}
	if film.Opening["guest"] != false {
		t.Error("the kept film must stay as it is")
	}
}
