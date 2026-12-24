// Open-sourced by BaoLT

// The row of stones of "Quảng Trường Kỳ Thạch". The client moves the row and counts the points on its own
// from the same start, so pop and settle copy its npcMove, toScore and bomb step by step, also where they
// are odd: the first stone of the row is not counted for its colour, and only stones that meet over a gap
// go away. Dead stones keep their place until the next stones roll in.
package gemplaza

const (
	Red    = 2092
	Yellow = 2093
	Blue   = 2094
	Green  = 2095
	Chest  = 2096
	Mine   = 2097

	preSize     = 20
	popSize     = 10
	reapSize    = 3
	lastPlace   = 84
	firstID     = 800001
	chestChance = 3
	mineChance  = 5
)

var colors = []int{Red, Yellow, Blue, Green}

type Stone struct {
	ID     int
	Kind   int
	Dead   bool
	Locked bool
}

type Row struct {
	queue  []*Stone
	pre    []*Stone
	nextID int
	random func(int) int
}

type Points struct {
	Total    int
	Battle   int
	Combo    int
	MaxCombo int
}

func newRow(random func(int) int) *Row {
	row := &Row{nextID: firstID, random: random}
	row.pre = row.fresh(preSize)
	return row
}

func (r *Row) fresh(count int) []*Stone {
	stones := make([]*Stone, count)
	for i := range stones {
		kind := colors[r.random(len(colors))]
		switch roll := r.random(100); {
		case roll < chestChance:
			kind = Chest
		case roll < chestChance+mineChance:
			kind = Mine
		}
		stones[i] = &Stone{ID: r.nextID, Kind: kind}
		r.nextID++
	}
	return stones
}

func (r *Row) find(id int) (int, *Stone) {
	for i, stone := range r.queue {
		if stone.ID == id && !stone.Dead {
			return i, stone
		}
	}
	return -1, nil
}

func (r *Row) pop(points *Points) (over bool) {
	kept := len(r.pre) - popSize
	row := append(append(make([]*Stone, 0, popSize+len(r.queue)), r.pre[kept:]...), r.queue...)
	r.pre = append(r.fresh(popSize), r.pre[:kept]...)
	for i, stone := range row {
		if stone.Dead {
			row[i] = nil
		}
	}
	for chain := 0; ; chain++ {
		if reachesEnd(row) {
			over = true
			break
		}
		if !settle(row, chain, points) {
			break
		}
		points.MaxCombo = max(points.MaxCombo, chain+1)
	}
	r.queue = r.queue[:0:0]
	for _, stone := range row {
		if stone != nil {
			r.queue = append(r.queue, stone)
		}
	}
	return over
}

func reachesEnd(row []*Stone) bool {
	place := 0
	for _, stone := range row {
		if stone == nil {
			continue
		}
		if place >= lastPlace {
			return true
		}
		place++
	}
	return false
}

func settle(row []*Stone, chain int, points *Points) (reaped bool) {
	kind, count, gaps := 0, 0, 0
	gap, met := false, false
	reap := func(end int) {
		if count < reapSize || !met {
			return
		}
		earned := count + count*chain
		points.Total += earned
		points.Combo += earned
		reaped = true
		for i := end - 1; i > end-1-count-gaps; i-- {
			row[i] = nil
		}
	}
	for i, stone := range row {
		switch {
		case stone == nil:
			if kind != 0 {
				gap = true
				gaps++
			}
		case kind == 0:
			kind = stone.Kind
		case kind == stone.Kind:
			count++
			met = met || gap
		default:
			reap(i)
			kind, count, gaps = stone.Kind, 1, 0
			gap, met = false, false
		}
	}
	reap(len(row))
	return reaped
}

func (r *Row) beat(at int) (points int) {
	stone := r.queue[at]
	stone.Dead = true
	if stone.Kind != Mine {
		return 1
	}
	return 1 + r.blow(at, -1) + r.blow(at, 1)
}

func (r *Row) blow(at, step int) (points int) {
	for i := at + step; i >= 0 && i < len(r.queue); i += step {
		stone := r.queue[i]
		wasMine := stone.Kind == Mine && !stone.Dead
		if !stone.Dead {
			points++
		}
		stone.Dead, stone.Locked = true, false
		if !wasMine {
			break
		}
	}
	return points
}
