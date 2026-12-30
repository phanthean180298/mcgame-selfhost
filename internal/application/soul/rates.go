// Chances that a crystal lights the next one, kept as a table the page of the rates may change while the server runs.
package soul

import "mcgame-server/internal/domain/rewardbook"

var crystalLightRates = rewardbook.NewRates(rewardbook.Table{
	Key: "rate_crystal", Title: "Mệnh Hồn, thắp sáng pha lê kế tiếp", Note: "Số ước lượng, bản gốc không ghi.\n" +
		"Sau mỗi lần rút ở một pha lê, đây là khả năng pha lê kế tiếp sáng lên, tính bằng %. Không trúng thì quay về pha lê 1.\n" +
		"Lần rút bằng vàng không dùng bảng này.\n" +
		"Ví dụ với 50, 40, 30, 20: từ pha lê 1 đi thẳng tới pha lê 5 là 50% × 40% × 30% × 20% = 1,2%.", Labels: []string{"Pha lê 1", "Pha lê 2", "Pha lê 3", "Pha lê 4"},
}, 50, 40, 30, 20)
