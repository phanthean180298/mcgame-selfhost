// Open-sourced by BaoLT

// Scoring formulas for Tinh Giới Thập Nhị Cung battle results.
// A win is worth at least one point, because the map and the next difficulty read "won" from the score.
package starinstance

const leastWinScore = 1

func ComputeScore(deaths int, elapsedSec int64) int {
	timePenalty := min(max(int(elapsedSec)/3, 0), 50)
	return max(min(100-deaths*20-timePenalty, 100), 0)
}
