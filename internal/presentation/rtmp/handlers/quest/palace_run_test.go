package quest

import (
	"testing"
	"time"

	appstarinstance "mcgame-server/internal/application/starinstance"
)

func TestPalacePanelMatchesTheClientTable(t *testing.T) {
	view := &appstarinstance.AutoRunView{Task: 112, Fights: 1, FightTime: 3 * time.Minute, DailyMax: 5, DailyUsed: 2}
	panel := palacePanel(view)
	if panel["taskName"] != "Cung Song Ngư" || panel["time"] != int64(180000) || panel["st"] != 0 || panel["smax"] != 5 || panel["snum"] != 2 {
		t.Fatalf("panel %+v", panel)
	}
	view.Running, view.Elapsed = true, time.Hour
	if st := palacePanel(view)["st"]; st != int64(178000) {
		t.Fatalf("a run that is over asks for its end soon: st %v", st)
	}
}

func TestFightsComeFromTheThirdArgument(t *testing.T) {
	if got := fightsArg([]interface{}{101.0, false, 4.0, 1.0}); got != 4 {
		t.Fatalf("got %d", got)
	}
	if got := fightsArg([]interface{}{101.0}); got != 0 {
		t.Fatalf("missing count gave %d", got)
	}
}
