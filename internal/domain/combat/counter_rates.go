// Open-sourced by BaoLT

// How much the counter rate weighs on the chain of a counter, for characters and for pets. The chain chance is multiplied by
// the fixed part plus the growing part times the counter rate, and what is gained that way stops at the top. The numbers are a
// reward table of the group "Tỉ lệ", so the admin page shows and changes them while the server runs. A fight keeps the numbers
// it began with.
package combat

import "mcgame-server/internal/domain/rewardbook"

const (
	heroCounterRow = 0
	petCounterRow  = 1
	fullChain      = 100.0
)

type counterChain struct{ base, part, top float64 }

type counterChains struct{ hero, pet counterChain }

var (
	counterFields = []rewardbook.Field{
		rewardbook.Number("base", "Phần cố định (%)", 0, 100),
		rewardbook.Number("part", "Phần tăng theo tỉ lệ phản (%)", 0, 200),
		rewardbook.Number("top", "Trần liên khi phản (%)", 0, 100),
	}
	counterRates = rewardbook.New(rewardbook.Table{
		Key: "rate_counter_chain", Group: "Tỉ lệ", Title: "Phản liên: tỉ lệ phản ảnh hưởng đến liên",
		Note: "Khi phản, liên = liên × (phần cố định + phần tăng × tỉ lệ phản), không vượt trần. Ai có liên gốc cao hơn trần " +
			"thì tối đa bằng liên gốc. Trận đang đánh giữ số cũ, trận mới dùng số mới.",
		Labels: []string{"Nhân vật", "Pet"}, Fields: counterFields,
		Rows: rewardbook.Rows(counterFields, []float64{80, 20, 100}, []float64{80, 70, 75}),
	})
)

func counterChainOf(row int) counterChain {
	cells := counterRates.Row(row)
	return counterChain{base: cells["base"] / fullChain, part: cells["part"] / fullChain, top: cells["top"]}
}

func currentCounterChains() *counterChains {
	return &counterChains{hero: counterChainOf(heroCounterRow), pet: counterChainOf(petCounterRow)}
}

func (c *counterChains) of(kind ParticipantType) counterChain {
	if c == nil {
		c = currentCounterChains()
	}
	if kind == ParticipantTypePet {
		return c.pet
	}
	return c.hero
}

func (c counterChain) chance(chain, counterRate float64) float64 {
	chain = min(chain, fullChain)
	weighed := chain * (c.base + c.part*clampFloat(counterRate/fullChain, 0, 1))
	return min(weighed, max(chain, c.top))
}
