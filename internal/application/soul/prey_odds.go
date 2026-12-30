// What a fortune stick (Xủ Quẻ) gives: first the colour, by the weights of the ball, then any soul of level one of
// that colour, all equally likely. The original odds are not known; the ones here give each ball its own colour.
package soul

import (
	"fmt"
	"math/rand"
	"sort"

	"mcgame-server/internal/domain/rewardbook"
)

const soulColours = 5

func colourFields() []rewardbook.Field {
	fields := make([]rewardbook.Field, soulColours)
	for colour, name := range [soulColours]string{"Trắng", "Lục", "Lam", "Tím", "Cam"} {
		fields[colour] = rewardbook.Number(colourKey(colour), name+" (trọng số)", 0, 1_000_000)
	}
	return fields
}

func colourKey(colour int) string { return fmt.Sprintf("colour%d", colour) }

var preyOdds = rewardbook.New(rewardbook.Table{
	Key: "soul_prey", Group: rewardbook.GroupLuck, Title: "Xủ Quẻ: màu của mệnh hồn",
	Note:   "Khả năng ra một màu là trọng số chia cho tổng của dòng. Tỉ lệ thật của bản gốc chưa tìm được, số hiện tại là ước lượng.",
	Labels: []string{"Quẻ 1 (4.000)", "Quẻ 2 (5.000)", "Quẻ 3 (7.000)", "Quẻ 4 (9.000)", "Quẻ 5 (12.000)", "Quẻ VIP (200 vàng)"}, Fields: colourFields(),
	Rows: rewardbook.Rows(colourFields(),
		[]float64{1, 0, 0, 0, 0}, []float64{0, 1, 0, 0, 0}, []float64{0, 0, 1, 0, 0}, []float64{0, 0, 0, 1, 0}, []float64{0, 0, 0, 0, 1}, []float64{0, 0, 0, 0, 1}),
})

func (s *Service) preyPool(colour int) []int {
	if s.gameData == nil {
		return nil
	}
	ids := make([]int, 0, 64)
	for _, tpl := range s.gameData.SoulAllPetSouls() {
		if tpl != nil && int(tpl.Type) == -1 && int(tpl.Color) == colour && int(tpl.Level) == 1 {
			ids = append(ids, int(tpl.ID))
		}
	}
	sort.Ints(ids)
	return ids
}

func (s *Service) rollPreySoul(index int, rng *rand.Rand) int {
	draw := rand.Intn
	if rng != nil {
		draw = rng.Intn
	}
	row, total := preyOdds.Row(index-1), 0
	pools := [soulColours][]int{}
	for colour := range pools {
		if row.Int(colourKey(colour)) > 0 {
			pools[colour] = s.preyPool(colour)
		}
		if len(pools[colour]) > 0 {
			total += row.Int(colourKey(colour))
		}
	}
	if total == 0 {
		return 0
	}
	at := draw(total)
	for colour, pool := range pools {
		if len(pool) == 0 {
			continue
		}
		if at -= row.Int(colourKey(colour)); at < 0 {
			return pool[draw(len(pool))]
		}
	}
	return 0
}
