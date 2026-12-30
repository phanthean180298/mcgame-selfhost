// workshopRates(): the chances in use of every workshop whose window shows them, so a window never shows a number the
// owner has changed since the client was packed. The answer is {"<table>": [[cell, ...], ...]}, the rows and columns
// in the order of the table. The client asks each time such a window opens.
package item

import (
	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/infrastructure/rtmp"
)

func (h *Handler) shownRates(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	answer := make(map[string]interface{})
	for key, rows := range rewardbook.ShownRates() {
		list := make([]interface{}, len(rows))
		for i, row := range rows {
			cells := make([]interface{}, len(row))
			for j, cell := range row {
				cells[j] = cell
			}
			list[i] = cells
		}
		answer[key] = list
	}
	return answer, nil
}
