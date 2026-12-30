// The chests with the prizes. What they hold is a table of the admin page: a row is one kind of prize, how many of it a
// chest holds and how many chests hold it. The original names high materials, divine pets and orange gear without any
// number; the starting rows hold materials only, with numbers chosen here, until Phan gives shares for the rest.
// The level of a prize is the level of a material, 1 to 6; for anything else it stays 1.
package treasurearena

import "mcgame-server/internal/domain/rewardbook"

const (
	firstChest    = 790000
	chestIDs      = 10000
	mostChests    = 20
	mostLevel     = 6
	commonLevel   = 4
	commonCount   = 5
	commonChests  = 3
	preciousLevel = 5
	preciousCount = 2
)

type Chest struct {
	ID, X, Y           int
	Item, Count, Level int
	taken              bool
}

var (
	prizeFields = []rewardbook.Field{
		rewardbook.Item(), rewardbook.Count(),
		rewardbook.Number("level", "Cấp nguyên liệu (1 đến 6, món khác để 1)", 1, mostLevel),
		rewardbook.Number("chests", "Số rương có món này", 0, mostChests),
	}
	prizes = rewardbook.New(rewardbook.Table{
		Key: "treasure_arena", Group: rewardbook.GroupEvent, Title: "Đoạt Bảo Kỳ Binh: quà trong rương", Fields: prizeFields,
		Note: "Rương hiện ra cho những người còn trụ lại, ai mở trước được trước. Mỗi rương một món, có khóa. Mỗi kênh có đủ số rương này, nhưng không nhiều hơn số chỗ trên bản đồ (60).",
		Rows: rewardbook.Rows(prizeFields,
			[]float64{7, commonCount, commonLevel, commonChests},
			[]float64{18, commonCount, commonLevel, commonChests},
			[]float64{22, commonCount, commonLevel, commonChests},
			[]float64{25, commonCount, commonLevel, commonChests},
			[]float64{27, commonCount, commonLevel, commonChests},
			[]float64{7, preciousCount, preciousLevel, 1},
			[]float64{18, preciousCount, preciousLevel, 1},
			[]float64{22, preciousCount, preciousLevel, 1},
			[]float64{25, preciousCount, preciousLevel, 1},
			[]float64{27, preciousCount, preciousLevel, 1},
		),
	})
)

func IsChest(id int) bool { return id >= firstChest && id < firstChest+chestIDs }

func (e *Event) fill(place *room) {
	spots := e.spots()
	order := e.shuffle(len(spots))
	for _, row := range prizes.Rows() {
		for range row.Int("chests") {
			if len(order) == 0 {
				return
			}
			spot := spots[order[0]]
			order = order[1:]
			chest := &Chest{ID: firstChest + e.nextID, X: spot[0], Y: spot[1], Item: row.Int("item"), Count: row.Int("count"), Level: row.Int("level")}
			e.nextID = (e.nextID + 1) % chestIDs
			place.chests[chest.ID] = chest
		}
	}
}

func (r *room) closedChests() []Chest {
	left := []Chest{}
	for _, chest := range r.chests {
		if !chest.taken {
			left = append(left, *chest)
		}
	}
	return left
}

func (e *Event) Chests(id int64) []Chest {
	e.mu.Lock()
	defer e.mu.Unlock()
	for _, place := range e.rooms {
		if place.shown && place.stands(id) {
			return place.closedChests()
		}
	}
	return nil
}

func (e *Event) Claim(id int64, chestID int) (Chest, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	for _, place := range e.rooms {
		chest := place.chests[chestID]
		if chest == nil {
			continue
		}
		if !place.stands(id) || PhaseAt(e.now()) == Closed {
			return Chest{}, ErrNotIn
		}
		if chest.taken || !place.shown {
			return Chest{}, ErrGone
		}
		chest.taken = true
		return *chest, nil
	}
	return Chest{}, ErrGone
}

func (e *Event) PutBack(chestID int) {
	e.mu.Lock()
	defer e.mu.Unlock()
	for _, place := range e.rooms {
		if chest := place.chests[chestID]; chest != nil {
			chest.taken = false
		}
	}
}

func (e *Event) Opened(chestID int) (viewers []int64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	for _, place := range e.rooms {
		if place.chests[chestID] != nil {
			delete(place.chests, chestID)
			return place.everyone()
		}
	}
	return nil
}
