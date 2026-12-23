// Open-sourced by BaoLT

// Rooms of the "Chiến Trường Dũng Sĩ": up to three players, a leader, a level range and a password.
// The client sends a password as a number, so leading zeros do not count.
// The leader queues the room when every member is ready; two queued rooms of the same size are matched.
// Rooms and points live in memory only. The original point table and the medal reward are not in the
// client, so a win gives winPoints, a loss gives lossPoints and no medal is paid.
package pvproom

import (
	"errors"
	"slices"
	"sort"
	"strconv"
	"sync"
)

const (
	Size       = 3
	MinLevel   = 50
	MaxLevel   = 180
	passLength = 6
	winPoints  = 3
	lossPoints = 1
)

var (
	ErrLevel    = errors.New("level does not fit the room")
	ErrPassword = errors.New("wrong room password")
	ErrFull     = errors.New("room is full")
	ErrNoRoom   = errors.New("room not found")
	ErrInRoom   = errors.New("already in a room")
	ErrLeader   = errors.New("only the leader can do this")
	ErrQueued   = errors.New("room is waiting for a match")
	ErrNotReady = errors.New("members are not ready")
)

type Member struct {
	ID    int64
	Name  string
	Level int
	Ready bool
}

type Room struct {
	ID       int
	Password string
	Min, Max int
	Queued   bool
	Fighting bool
	Members  [Size]*Member
}

type Lobby struct {
	mu     sync.Mutex
	nextID int
	rooms  map[int]*Room
	queue  []int
	points map[int64]int
}

func NewLobby() *Lobby {
	return &Lobby{rooms: map[int]*Room{}, points: map[int64]int{}}
}

func (r *Room) Leader() int64 {
	if r.Members[0] == nil {
		return 0
	}
	return r.Members[0].ID
}

func (r *Room) IDs() []int64 {
	ids := make([]int64, 0, Size)
	for _, member := range r.Members {
		if member != nil {
			ids = append(ids, member.ID)
		}
	}
	return ids
}

func (r *Room) copy() Room {
	result := *r
	for i, member := range r.Members {
		if member != nil {
			clone := *member
			result.Members[i] = &clone
		}
	}
	return result
}

func (l *Lobby) find(charID int64) (*Room, int) {
	for _, room := range l.rooms {
		for i, member := range room.Members {
			if member != nil && member.ID == charID {
				return room, i
			}
		}
	}
	return nil, -1
}

func (l *Lobby) Rooms() []Room {
	l.mu.Lock()
	defer l.mu.Unlock()
	rooms := make([]Room, 0, len(l.rooms))
	for _, room := range l.rooms {
		rooms = append(rooms, room.copy())
	}
	sort.Slice(rooms, func(i, j int) bool { return rooms[i].ID < rooms[j].ID })
	return rooms
}

func (l *Lobby) RoomOf(charID int64) (Room, bool) {
	l.mu.Lock()
	defer l.mu.Unlock()
	room, _ := l.find(charID)
	if room == nil {
		return Room{}, false
	}
	return room.copy(), true
}

func (l *Lobby) Create(member Member) (Room, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if member.Level < MinLevel {
		return Room{}, ErrLevel
	}
	if room, _ := l.find(member.ID); room != nil {
		return Room{}, ErrInRoom
	}
	l.nextID++
	room := &Room{ID: l.nextID, Min: MinLevel, Max: MaxLevel}
	room.Members[0] = &Member{ID: member.ID, Name: member.Name, Level: member.Level}
	l.rooms[room.ID] = room
	return room.copy(), nil
}

func (l *Lobby) Join(roomID int, password string, invited bool, member Member) (Room, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	room := l.rooms[roomID]
	if room == nil {
		return Room{}, ErrNoRoom
	}
	if current, _ := l.find(member.ID); current != nil {
		return Room{}, ErrInRoom
	}
	if room.Queued || room.Fighting {
		return Room{}, ErrQueued
	}
	if member.Level < room.Min || member.Level > room.Max {
		return Room{}, ErrLevel
	}
	if !invited && !samePassword(room.Password, password) {
		return Room{}, ErrPassword
	}
	for i := range room.Members {
		if room.Members[i] == nil {
			room.Members[i] = &Member{ID: member.ID, Name: member.Name, Level: member.Level}
			return room.copy(), nil
		}
	}
	return Room{}, ErrFull
}

func samePassword(wanted, given string) bool {
	if wanted == "" || wanted == given {
		return true
	}
	left, leftErr := strconv.Atoi(wanted)
	right, rightErr := strconv.Atoi(given)
	return leftErr == nil && rightErr == nil && left == right
}

func (l *Lobby) Leave(charID int64) (left Room, found bool) {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.leave(charID)
}

func (l *Lobby) leave(charID int64) (Room, bool) {
	room, index := l.find(charID)
	if room == nil {
		return Room{}, false
	}
	room.Members[index] = nil
	l.unqueue(room)
	rest := slices.DeleteFunc(slices.Clone(room.Members[:]), func(member *Member) bool { return member == nil })
	room.Members = [Size]*Member{}
	copy(room.Members[:], rest)
	if len(rest) == 0 {
		delete(l.rooms, room.ID)
	} else {
		room.Members[0].Ready = false
	}
	return room.copy(), true
}

func (l *Lobby) Kick(leaderID, targetID int64) (Room, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	room, index := l.find(leaderID)
	other, _ := l.find(targetID)
	if room == nil || index != 0 || other != room || leaderID == targetID {
		return Room{}, ErrLeader
	}
	if room.Queued || room.Fighting {
		return Room{}, ErrQueued
	}
	left, _ := l.leave(targetID)
	return left, nil
}

func (l *Lobby) change(leaderID int64, edit func(*Room) error) (Room, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	room, index := l.find(leaderID)
	if room == nil || index != 0 {
		return Room{}, ErrLeader
	}
	if err := edit(room); err != nil {
		return Room{}, err
	}
	return room.copy(), nil
}

func (l *Lobby) SetLimit(leaderID int64, low, high int) (Room, error) {
	return l.change(leaderID, func(room *Room) error {
		if low < MinLevel || high > MaxLevel || low > high {
			return ErrLevel
		}
		room.Min, room.Max = low, high
		return nil
	})
}

func (l *Lobby) SetPassword(leaderID int64, password string) (Room, error) {
	return l.change(leaderID, func(room *Room) error {
		if password != "" {
			number, err := strconv.Atoi(password)
			if err != nil || number < 0 || len(password) > passLength {
				return ErrPassword
			}
		}
		room.Password = password
		return nil
	})
}

func (l *Lobby) unqueue(room *Room) {
	room.Queued = false
	l.queue = slices.DeleteFunc(l.queue, func(id int) bool { return id == room.ID })
}

func (l *Lobby) Points(charID int64) (points, rank int) {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.pointsOf(charID)
}

func (l *Lobby) pointsOf(charID int64) (points, rank int) {
	points, rank = l.points[charID], 1
	for id, other := range l.points {
		if id != charID && other > points {
			rank++
		}
	}
	return points, rank
}
