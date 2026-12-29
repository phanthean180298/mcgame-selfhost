package autorise

import (
	"context"
	"math"
	"testing"

	"mcgame-server/internal/application/statfeature"
	domainrise "mcgame-server/internal/domain/autorise"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type game struct {
	char                   character.Character
	stones, level, exp     int
	progress, medal, tries int
}

func (g *game) GetByID(context.Context, int64) (*character.Character, error) { return &g.char, nil }

func (g *game) CountCarriedItemsByTemplateID(context.Context, int64, int) (int, error) {
	return g.stones, nil
}

func (g *game) Contract(context.Context, int64, int) (statfeature.ContractStep, error) {
	if g.level >= contractMost {
		return statfeature.ContractStep{Level: g.level}, statfeature.ErrGrowthDone
	}
	return statfeature.ContractStep{Level: g.level, Exp: g.exp, Stones: 10}, nil
}

func (g *game) AutoRise(context.Context, int64) (domainrise.View, int, error) {
	return domainrise.View{Level: g.medal, Most: 100, Mark: string(rune(g.medal*1000 + g.progress))}, 975 - g.progress, nil
}

func (g *game) Nested(_ *rtmp.RPCContext, method string, args []interface{}) (interface{}, error) {
	g.tries++
	if method == "levelUpEMedalByGold" {
		gold := medalSmall
		if args[1] == float64(1) {
			gold = medalLarge
		}
		g.char.Gold -= int64(gold)
		if g.progress += gold; g.progress >= 975 {
			g.medal, g.progress = g.medal+1, g.progress-975
		}
		return nil, nil
	}
	used := min(g.stones, 10)
	g.stones -= used
	if g.char.SelectedGoldType == purseOfGold {
		g.char.Gold -= int64(10 - used)
	} else {
		g.char.GoldBind -= int64(10 - used)
	}
	if g.exp += 20; g.exp >= 60 {
		g.level, g.exp = g.level+1, 0
	}
	return map[string]interface{}{"newLvl": g.level, "newExp": g.exp}, nil
}

func newGame(g *game) (*Handler, *rtmp.RPCContext) {
	h := NewHandler(Sources{Characters: g, Bag: g, Contracts: g, Medals: g}, zap.NewNop())
	h.calls = g
	return h, &rtmp.RPCContext{Context: context.Background(), CharacterID: "1", ConnID: 9}
}

func play(t *testing.T, h *Handler, ctx *rtmp.RPCContext, args ...interface{}) map[string]interface{} {
	t.Helper()
	answer, err := h.Start(ctx, args)
	for err == nil && answer.(map[string]interface{})["ok"] == true && answer.(map[string]interface{})["reason"] == "" {
		answer, err = h.Next(ctx, nil)
	}
	if err != nil {
		t.Fatal(err)
	}
	return answer.(map[string]interface{})
}

func TestContractUsesTheBagThenTheChosenPurse(t *testing.T) {
	g := &game{char: character.Character{ID: 1, Gold: 5000, GoldBind: 5000, SelectedGoldType: purseOfGold}, stones: 25}
	h, ctx := newGame(g)
	got := play(t, h, ctx, "contract", 1.0, 0.0, 1003.0, 0.0)
	if got["reason"] != "budget" || got["spent"] != 995.0 || g.char.Gold != 5000-995 || g.char.GoldBind != 5000 || g.stones != 0 {
		t.Fatalf("%v, gold %d, bound %d, stones %d", got, g.char.Gold, g.char.GoldBind, g.stones)
	}
	if len(h.runs) != 0 {
		t.Fatal("a run that ended must be gone")
	}
}

func TestStopLevelAndStop(t *testing.T) {
	g := &game{char: character.Character{ID: 1, GoldBind: 100000}}
	h, ctx := newGame(g)
	if got := play(t, h, ctx, "contract", 2.0, 0.0, 90000.0, 3.0); got["reason"] != "target" || got["level"] != 3 || got["spent"] != 90.0 {
		t.Fatalf("%v", got)
	}
	first, _ := h.Start(ctx, []interface{}{"contract", 2.0, 0.0, 90000.0, 0.0})
	if first.(map[string]interface{})["reason"] != "" {
		t.Fatalf("one part must not be the whole run: %v", first)
	}
	other := *ctx
	other.ConnID = 10
	if got, _ := h.Next(&other, nil); got.(map[string]interface{})["ok"] != false {
		t.Fatal("another connection must not go on with the run")
	}
	if got, _ := h.Stop(ctx, nil); got.(map[string]interface{})["reason"] != "stopped" {
		t.Fatalf("%v", got)
	}
	tries := g.tries
	if got, _ := h.Next(ctx, nil); got.(map[string]interface{})["ok"] != false || g.tries != tries {
		t.Fatal("nothing may be spent after the stop")
	}
}

func TestMedalTakesTheBigPressOnlyWhereItFits(t *testing.T) {
	g := &game{char: character.Character{ID: 1, Gold: 3000}}
	h, ctx := newGame(g)
	got := play(t, h, ctx, "medal", 0.0, 0.0, 1025.0, 0.0)
	if got["spent"] != 1000.0 || g.char.Gold != 2000 || g.medal != 1 || g.progress != 25 || g.tries != 11 {
		t.Fatalf("%v, gold %d, medal %d+%d in %d tries", got, g.char.Gold, g.medal, g.progress, g.tries)
	}
}

func TestBadNumbersSpendNothing(t *testing.T) {
	g := &game{char: character.Character{ID: 1, GoldBind: 1000}}
	h, ctx := newGame(g)
	for _, gold := range []interface{}{0.0, -5.0, 1.5, math.NaN(), math.Inf(1), 1e15, "100", nil} {
		got, err := h.Start(ctx, []interface{}{"contract", 1.0, 0.0, gold, 0.0})
		if err != nil || got.(map[string]interface{})["ok"] != false {
			t.Fatalf("%v: %v %v", gold, got, err)
		}
	}
	for _, args := range [][]interface{}{{"nothing", 1.0, 0.0, 10.0, 0.0}, {"contract", -1.0, 0.0, 10.0, 0.0}, {}} {
		if _, err := h.Start(ctx, args); err == nil {
			t.Fatalf("%v must be refused", args)
		}
	}
	if g.tries != 0 || g.char.GoldBind != 1000 {
		t.Fatal("something was spent")
	}
}
