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
		Key: "rate_counter_chain", Group: rewardbook.GroupRate, Title: "Phản liên: tỉ lệ phản ảnh hưởng đến liên",
		Note: "Chỉ dùng khi đánh trả (phản), không đổi đòn đánh thường, chiêu tự ra và quái.\n" +
			"Liên khi phản = liên gốc × (phần cố định + phần tăng × tỉ lệ phản). Liên này là khả năng ra thêm đòn sau mỗi đòn, tối đa 11 đòn.\n" +
			"Phần cố định: phần liên luôn giữ, kể cả khi phản bằng 0. Tăng số này thì ai phản cũng nhiều đòn hơn.\n" +
			"Phần tăng: phản càng cao càng được cộng, phản 100 thì cộng đủ. Tăng số này thì chỉ người phản cao mạnh lên.\n" +
			"Trần: liên khi phản không vượt số này, trừ khi liên gốc đã cao hơn, lúc đó tối đa bằng liên gốc.\n" +
			"Trần 70 là trung bình 3,3 đòn, 75 là 3,8, 80 là 4,6, 90 là 6,9.\n" +
			"Ví dụ với số ban đầu: nhân vật 50 liên, 40 phản: 50 × (80% + 20% × 40%) = 44.\n" +
			"Pet 57 liên, 100 phản: 57 × (80% + 70%) = 85,5, chạm trần nên còn 75.\n" +
			"Trận đang đánh giữ số cũ, trận mới dùng số mới.",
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
