// Open-sourced by BaoLT

// Ready state, waiting queue and match results.
package pvproom

import "slices"

type Match struct {
	Left, Right Room
}

type Score struct {
	CharacterID   int64
	Before, After int
	Rank          int
	Won           bool
}

func (l *Lobby) ToggleReady(charID int64) (room Room, index int, err error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	found, position := l.find(charID)
	if found == nil {
		return Room{}, 0, ErrNoRoom
	}
	if position == 0 {
		return Room{}, 0, ErrLeader
	}
	if found.Queued || found.Fighting {
		return Room{}, 0, ErrQueued
	}
	found.Members[position].Ready = !found.Members[position].Ready
	return found.copy(), position + 1, nil
}

func (l *Lobby) ToggleQueue(leaderID int64) (Room, *Match, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	room, position := l.find(leaderID)
	if room == nil || position != 0 {
		return Room{}, nil, ErrLeader
	}
	if room.Fighting {
		return Room{}, nil, ErrQueued
	}
	if room.Queued {
		l.unqueue(room)
		return room.copy(), nil, nil
	}
	for _, member := range room.Members[1:] {
		if member != nil && !member.Ready {
			return Room{}, nil, ErrNotReady
		}
	}
	match := l.enqueue(room)
	return room.copy(), match, nil
}

func (l *Lobby) enqueue(room *Room) *Match {
	for _, id := range l.queue {
		other := l.rooms[id]
		if other == nil || len(other.IDs()) != len(room.IDs()) {
			continue
		}
		l.unqueue(other)
		other.Fighting, room.Fighting = true, true
		return &Match{Left: other.copy(), Right: room.copy()}
	}
	room.Queued = true
	l.queue = append(l.queue, room.ID)
	return nil
}

func (l *Lobby) Release(roomIDs ...int) {
	l.mu.Lock()
	defer l.mu.Unlock()
	for _, id := range roomIDs {
		if room := l.rooms[id]; room != nil {
			room.Fighting = false
		}
	}
}

func (l *Lobby) Finish(match Match, leftWon bool) []Score {
	l.Release(match.Left.ID, match.Right.ID)
	l.mu.Lock()
	defer l.mu.Unlock()
	scores := make([]Score, 0, 2*Size)
	for _, id := range slices.Concat(match.Left.IDs(), match.Right.IDs()) {
		won := slices.Contains(match.Left.IDs(), id) == leftWon
		gain := lossPoints
		if won {
			gain = winPoints
		}
		before := l.points[id]
		l.points[id] = before + gain
		scores = append(scores, Score{CharacterID: id, Before: before, After: before + gain, Won: won})
	}
	for i := range scores {
		_, scores[i].Rank = l.pointsOf(scores[i].CharacterID)
	}
	return scores
}
