// Open-sourced by BaoLT

// Counts the pets won at the wish tree by colour, for the achievements. The quality of a prize is ten times the growth.
package lotto

import (
	"strconv"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
)

const petPrize = "12"

func countWishedPets(ctx *rtmp.RPCContext, bag []any, drawn int) {
	for _, color := range wishedPetColors(bag, drawn) {
		ctx.Count("wish_pet", color, 1)
	}
}

func wishedPetColors(bag []any, drawn int) []int64 {
	colors := []int64{}
	for _, prize := range bag[max(len(bag)-drawn, 0):] {
		entry, _ := prize.(map[string]any)
		quality, _ := entry["q"].(string)
		growth, err := strconv.ParseFloat(quality, 64)
		if entry["ti"] == petPrize && err == nil {
			colors = append(colors, int64(domainpet.ColorByGrowRate(growth/10)+1))
		}
	}
	return colors
}
