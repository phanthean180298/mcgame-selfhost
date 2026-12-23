// Evolution and feather stages of a pet. The stage is kept in the pet's properties as the client reads it.
// Aptitude from the stage is added while the stats are calculated, so the pet's own aptitude never changes.
// A failed try falls back to stage 0, 3 or 6 of the round, a protected one keeps the stage.
// Gold buys the way up to the next of those checkpoints.
package pet

import (
	"time"

	"mcgame-server/internal/gamedata/predef"
)

const (
	featherInfoKey     = "envoInfo"
	featherLastStage   = 9
	featherRounds      = 3
	featherCheckpoint  = 3
	featherPointFactor = 5
)

var (
	featherPoints  = [featherRounds][featherLastStage]int{{10, 10, 10, 20, 20, 20, 30, 30, 30}, {15, 15, 15, 30, 30, 30, 45, 45, 45}, {20, 20, 20, 40, 40, 40, 60, 60, 60}}
	featherGold    = [featherRounds][featherLastStage]int64{{600, 500, 400, 1900, 1800, 1500, 3900, 3700, 3100}, {1100, 1000, 800, 3500, 3400, 2800, 7700, 7500, 6400}, {1600, 1500, 1300, 5700, 5600, 4700, 12000, 11500, 10000}}
	featherProtect = [featherRounds][featherLastStage]int{{0, 1, 2, 0, 1, 4, 0, 2, 9}, {0, 1, 3, 0, 1, 8, 0, 3, 16}, {0, 1, 4, 0, 2, 12, 0, 3, 18}}
	featherOdds    = [featherRounds][featherLastStage]int{{35, 29, 24, 30, 24, 20, 25, 20, 20}, {29, 24, 23, 24, 21, 18, 20, 18, 16}, {30, 24, 19, 24, 20, 16, 24, 18, 12}}
)

type FeatherStage struct {
	Round int
	Stage int
}

func (f FeatherStage) Last() bool {
	return f.Round >= featherRounds-1 && f.Stage >= featherLastStage
}

func (f FeatherStage) Points() int     { return featherPointFactor * featherPoints[f.Round][f.Stage] }
func (f FeatherStage) Gold() int64     { return featherGold[f.Round][f.Stage] }
func (f FeatherStage) Protection() int { return featherProtect[f.Round][f.Stage] }
func (f FeatherStage) Odds() int       { return featherOdds[f.Round][f.Stage] }

func (f FeatherStage) Next() FeatherStage {
	return f.reach(f.Stage + 1)
}

func (f FeatherStage) NextCheckpoint() FeatherStage {
	return f.reach((f.Stage/featherCheckpoint + 1) * featherCheckpoint)
}

func (f FeatherStage) reach(stage int) FeatherStage {
	if f.Last() {
		return f
	}
	next := FeatherStage{Round: f.Round, Stage: stage}
	if next.Stage == featherLastStage && next.Round < featherRounds-1 {
		return FeatherStage{Round: next.Round + 1}
	}
	return next
}

func (f FeatherStage) Failed(protected bool) FeatherStage {
	if protected {
		return f
	}
	return FeatherStage{Round: f.Round, Stage: f.Stage / featherCheckpoint * featherCheckpoint}
}

func (f FeatherStage) Wire() map[string]interface{} {
	return map[string]interface{}{"envo": 1, "round": f.Round, "stage": f.Stage}
}

func wireInt(value interface{}) int {
	switch v := value.(type) {
	case float64:
		return int(v)
	case int64:
		return int(v)
	case int:
		return v
	}
	return 0
}

func (p *Pet) Feather() (FeatherStage, bool) {
	info, ok := p.Property[featherInfoKey].(map[string]interface{})
	if !ok || wireInt(info["envo"]) != 1 {
		return FeatherStage{}, false
	}
	return FeatherStage{
		Round: min(max(wireInt(info["round"]), 0), featherRounds-1),
		Stage: min(max(wireInt(info["stage"]), 0), featherLastStage),
	}, true
}

func (p *Pet) SetFeather(stage FeatherStage) {
	if p.Property == nil {
		p.Property = map[string]interface{}{}
	}
	p.Property[featherInfoKey] = stage.Wire()
	p.UpdatedAt = time.Now()
}

func (p *Pet) featherAptitude() [5]float64 {
	bonus := [5]float64{}
	stage, ok := p.Feather()
	if !ok {
		return bonus
	}
	table := predef.PetFeatherAptitude[p.TemplateID]
	for i := range bonus {
		bonus[i] = float64(table[i][stage.Round][stage.Stage])
	}
	return bonus
}
