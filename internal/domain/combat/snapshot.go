// A copy of a battle at one moment, for readers outside the battle such as the browser gateway.
package combat

type BattleSnapshot struct {
	ID           string
	Round        int
	Participants []Participant
	Actions      []BattleAction
	Ended        bool
	PlayerFled   bool
	Winner       Side
	Result       *BattleResult
}

func (b *Battle) Snapshot(skipActions int) BattleSnapshot {
	victory, winner := b.CheckVictory()

	b.mu.RLock()
	defer b.mu.RUnlock()

	closed := b.State == BattleStateEnded || b.State == BattleStateCancelled
	s := BattleSnapshot{
		ID: b.ID, Round: b.CurrentRound, Ended: closed || victory || b.PlayerFled,
		PlayerFled: b.PlayerFled, Winner: winner, Result: b.Result,
	}
	if b.Result != nil {
		s.Winner = b.Result.WinnerSide
	}
	for _, p := range b.Participants {
		s.Participants = append(s.Participants, *p)
	}
	for _, a := range b.Actions[min(max(skipActions, 0), len(b.Actions)):] {
		s.Actions = append(s.Actions, *a)
	}
	return s
}

func (s BattleSnapshot) HasPlace(position int) bool {
	for _, p := range s.Participants {
		if p.Position == position {
			return true
		}
	}
	return false
}
