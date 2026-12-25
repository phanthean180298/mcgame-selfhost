// One call at a time for each character. The calls of one connection already come one after another, but nothing keeps
// an account from opening a second connection with the same character. Handlers read a balance or a stack and write
// the rest back, so two calls at the same moment could spend the same coins or items twice.
package rtmp

import "sync"

type characterTurns struct {
	mu    sync.Mutex
	turns map[string]*characterTurn
}

type characterTurn struct {
	mu      sync.Mutex
	waiting int
}

func newCharacterTurns() *characterTurns {
	return &characterTurns{turns: make(map[string]*characterTurn)}
}

func (t *characterTurns) take(characterID string) func() {
	if characterID == "" {
		return func() {}
	}
	t.mu.Lock()
	turn, ok := t.turns[characterID]
	if !ok {
		turn = &characterTurn{}
		t.turns[characterID] = turn
	}
	turn.waiting++
	t.mu.Unlock()

	turn.mu.Lock()
	return func() {
		turn.mu.Unlock()
		t.mu.Lock()
		defer t.mu.Unlock()
		turn.waiting--
		if turn.waiting == 0 {
			delete(t.turns, characterID)
		}
	}
}
