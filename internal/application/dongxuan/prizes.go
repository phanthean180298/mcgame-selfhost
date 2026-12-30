// What every invader of Đông Huyền pays: experience and money for the players, points for the player and the league.
package dongxuan

import (
	"slices"

	"mcgame-server/internal/domain/rewardbook"
)

var (
	prizeKinds  = []int{Plain, Doubling, Rousing, Triple, Locking, Slowing, Purple, Orange}
	prizeFields = []rewardbook.Field{
		rewardbook.Decimal("exp", "Kinh nghiệm (lần kinh nghiệm cấp)", 0, 100), rewardbook.Decimal("money", "Tiền (lần kinh nghiệm cấp)", 0, 100),
		rewardbook.Number("own", "Điểm cá nhân", 0, 1000), rewardbook.Number("league", "Điểm phe", 0, 1000),
	}
	prizeBook = rewardbook.New(rewardbook.Table{
		Key: "dongxuan", Group: rewardbook.GroupEvent, Title: "Võ Đài Đông Huyền: thắng quái",
		Labels: []string{"Kẻ Xâm Lược Lam", "Lam, nhân đôi điểm", "Lam, tăng sức", "Lam, ba điểm phe", "Lam, khóa", "Lam, làm chậm", "Kẻ Xâm Lược Tím", "Kẻ Xâm Lược Cam"}, Fields: prizeFields,
		Rows: rewardbook.Rows(prizeFields,
			[]float64{1.2, 0.4, 1, 1}, []float64{1.2, 0.4, 1, 1}, []float64{1.2, 0.4, 1, 1}, []float64{1.2, 0.4, 1, 3},
			[]float64{1.2, 0.4, 1, 1}, []float64{1.2, 0.4, 1, 1}, []float64{2.4, 1, 2, 3}, []float64{4.8, 2, 4, 5}),
	})
)

func prizeOf(npc int) (prize, bool) {
	at := slices.Index(prizeKinds, npc)
	if at < 0 {
		return prize{}, false
	}
	row := prizeBook.Row(at)
	return prize{Exp: row["exp"], Money: row["money"], Own: row.Int("own"), League: row.Int("league")}, true
}

func tripleLeague() int {
	triple, _ := prizeOf(Triple)
	return triple.League
}
