// Levels of harvested minerals: every piece of a harvest draws its own level from 1 to 6. The colour
// code of a crafting material is its level minus one. The original always gave level 1; these odds are
// our own (Phan, 2026-12-29) and are changed on the admin page, which writes manor_level_weights in
// public.game_tuning. Weights are parts of their sum, 10,000 by default, so 5 is 0.05%.
package farm

const MaterialLevels = 6

type LevelWeights [MaterialLevels]int

var DefaultLevelWeights = LevelWeights{7000, 2000, 700, 250, 45, 5}

func (w LevelWeights) sum() int {
	total := 0
	for _, weight := range w {
		if weight < 0 {
			return 0
		}
		total += weight
	}
	return total
}

func LevelWeightsFrom(values []int) (LevelWeights, bool) {
	var weights LevelWeights
	if len(values) != MaterialLevels {
		return weights, false
	}
	copy(weights[:], values)
	return weights, weights.sum() > 0
}

func (w LevelWeights) Draw(pieces int, intn func(int) int) [MaterialLevels]int {
	var drawn [MaterialLevels]int
	total := w.sum()
	if total <= 0 {
		w, total = DefaultLevelWeights, DefaultLevelWeights.sum()
	}
	for range pieces {
		roll := intn(total)
		for level, weight := range w {
			if roll < weight {
				drawn[level]++
				break
			}
			roll -= weight
		}
	}
	return drawn
}
