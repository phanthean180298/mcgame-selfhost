// Chances that a crystal lights the next one, kept as a table the page of the rates may change while the server runs.
package soul

import "mcgame-server/internal/domain/rewardbook"

var crystalLightRates = rewardbook.NewRates(rewardbook.Table{
	Key: "rate_crystal", Title: "Mệnh Hồn, thắp sáng pha lê kế tiếp", Note: "Số ước lượng.", Labels: []string{"Pha lê 1", "Pha lê 2", "Pha lê 3", "Pha lê 4"},
}, 50, 40, 30, 20)
