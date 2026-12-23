// Open-sourced by BaoLT

// Who sits where in the training rooms, kept in memory for the panel. A character comes back to the list
// from their own saved training after a server restart, to the first free seat. A seat held for two hours
// can be taken by another player who beats the holder's pet.
package tower

import (
	"errors"
	"maps"
	"sync"
	"time"
)

const (
	Seats       = 5
	publicShown = 5
	guardTime   = 2 * time.Hour
)

var ErrSeat = errors.New("advanced seat not free")

type Guest struct {
	ID    int64
	Name  string
	Icon  int64
	Start time.Time
}

type Rooms struct {
	mu     sync.Mutex
	seats  map[int]Guest
	public map[int64]Guest
}

func NewRooms() *Rooms {
	return &Rooms{seats: map[int]Guest{}, public: map[int64]Guest{}}
}

func (r *Rooms) clean(now time.Time) {
	for seat, guest := range r.seats {
		if state := (State{Start: guest.Start, Advanced: true}); !now.Before(state.end()) {
			delete(r.seats, seat)
		}
	}
	for id, guest := range r.public {
		if state := (State{Start: guest.Start}); !now.Before(state.end()) {
			delete(r.public, id)
		}
	}
}

func (r *Rooms) seatOf(id int64) int {
	for seat, guest := range r.seats {
		if guest.ID == id {
			return seat
		}
	}
	return 0
}

func (r *Rooms) Holder(seat int, now time.Time) (guest Guest, taken, open bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.clean(now)
	guest, taken = r.seats[seat]
	return guest, taken, taken && now.Sub(guest.Start) >= guardTime
}

func (r *Rooms) Sit(seat int, guest Guest, instead int64) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if seat < 1 || seat > Seats || r.seatOf(guest.ID) > 0 || r.seats[seat].ID != instead {
		return ErrSeat
	}
	r.seats[seat] = guest
	return nil
}

func (r *Rooms) Leave(id int64) {
	r.mu.Lock()
	defer r.mu.Unlock()
	delete(r.public, id)
	if seat := r.seatOf(id); seat > 0 {
		delete(r.seats, seat)
	}
}

func (r *Rooms) Sync(guest Guest, advanced bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if !advanced {
		r.public[guest.ID] = guest
		return
	}
	if r.seatOf(guest.ID) > 0 {
		return
	}
	for seat := 1; seat <= Seats; seat++ {
		if _, taken := r.seats[seat]; !taken {
			r.seats[seat] = guest
			return
		}
	}
}

func (r *Rooms) List(now time.Time) (seats map[int]Guest, public []Guest) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.clean(now)
	for _, guest := range r.public {
		if public = append(public, guest); len(public) == publicShown {
			break
		}
	}
	return maps.Clone(r.seats), public
}

func (g Guest) CanBeTaken(now time.Time) bool { return now.Sub(g.Start) >= guardTime }
