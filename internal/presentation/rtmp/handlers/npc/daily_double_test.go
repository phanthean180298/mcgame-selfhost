// The pay officer answers with the buff he started, says so when it was taken today, and keeps the token exchange shut.
package npc

import (
	"context"
	"os"
	"regexp"
	"testing"

	appbuff "mcgame-server/internal/application/buff"
	domainbuff "mcgame-server/internal/domain/buff"

	"go.uber.org/zap"
)

type fixedDoubles struct{ err error }

func (f fixedDoubles) TakeDailyDouble(context.Context, int64, appbuff.DailyDouble) ([]*domainbuff.Buff, error) {
	if f.err != nil {
		return nil, f.err
	}
	return []*domainbuff.Buff{{ID: 1, BuffID: appbuff.SpiritDouble}}, nil
}

func (f fixedDoubles) BuildLongBuffPayload(*domainbuff.Buff) map[string]interface{} { return nil }

func TestPayOfficerAnswers(t *testing.T) {
	h := &Handler{logger: zap.NewNop()}
	if _, _, err := h.takeDouble(context.Background(), 1, appbuff.DailySpirit, doubleSpiritText); err == nil {
		t.Fatal("a handler without buffs must refuse")
	}
	h.SetDailyDoubles(fixedDoubles{})
	if started, text, err := h.takeDouble(context.Background(), 1, appbuff.DailySpirit, doubleSpiritText); err != nil || len(started) != 1 || text != doubleSpiritText {
		t.Fatalf("started %d, %q, %v", len(started), text, err)
	}
	h.SetDailyDoubles(fixedDoubles{err: appbuff.ErrDoubleTaken})
	if started, text, err := h.takeDouble(context.Background(), 1, appbuff.DailySpirit, doubleSpiritText); err != nil || len(started) != 0 || text != doubleTakenText {
		t.Fatalf("second take: started %d, %q, %v", len(started), text, err)
	}
}

func TestWarGodTokenStaysShut(t *testing.T) {
	source, err := os.ReadFile("npc_script.go")
	if err != nil {
		t.Fatal(err)
	}
	shut := regexp.MustCompile(`case "exchange_war_god_token", "receive_ma_huyet":\s+ctx\.Connection\.SendCallback\("onNpcMsg", 186, "Tính năng đang phát triển"\)`)
	if !shut.Match(source) {
		t.Fatal("the war god token exchange must keep its answer until Phan opens it")
	}
}
