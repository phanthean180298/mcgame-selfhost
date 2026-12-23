// Open-sourced by BaoLT

// Element formulas of the natural energy panel. Every cycle draws six new ones of two to four elements.
// The last elements picked must match a formula in order; the longest match wins.
package astrology

import (
	"math/rand/v2"
	"slices"
)

const FirstFormulaMult = 9

var (
	formulaLengths = [...]int{2, 2, 3, 3, 4, 4}
	formulaAwards  = [...]int{90, 90, 140, 140, 195, 195}
	formulaPrices  = [...]int64{180, 180, 280, 280, 380, 380}
)

func FormulaAwards() []int { return formulaAwards[:] }

func drawFormulas() [][]int {
	formulas := make([][]int, 0, len(formulaLengths))
	for len(formulas) < len(formulaLengths) {
		formula := make([]int, 0, MaxCollected)
		for range formulaLengths[len(formulas)] {
			formula = append(formula, rand.IntN(MaxStarSid)+MinStarSid)
		}
		if !slices.ContainsFunc(formulas, func(other []int) bool { return slices.Equal(other, formula) }) {
			formulas = append(formulas, formula)
		}
	}
	return formulas
}

func (state *AstrologicState) match() *FormulaAward {
	for fid := len(state.Formulas) - 1; fid >= 0; fid-- {
		formula := state.Formulas[fid]
		rest := len(state.StarsCollected) - len(formula)
		if rest < 0 || !slices.Equal(state.StarsCollected[rest:], formula) {
			continue
		}
		award := &FormulaAward{Aid: formulaAwards[fid], Fid: fid, Formula: formula, Mult: 1, Stars: slices.Clone(state.StarsCollected[:rest]), Points: formulaAwards[fid]}
		if len(state.Completed) == 0 {
			award.Mult = FirstFormulaMult
			award.Points *= FirstFormulaMult + 1
		}
		return award
	}
	return nil
}
