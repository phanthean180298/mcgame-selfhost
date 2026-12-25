package announce

import (
	"context"
	"errors"
	"slices"
	"testing"

	"go.uber.org/zap"
)

type fakeStore struct {
	due  []Message
	err  error
	sent map[int64]int
}

func (f *fakeStore) Claim(context.Context) ([]Message, error) {
	due := f.due
	f.due = slices.DeleteFunc(slices.Clone(due), func(m Message) bool { return m.Kind != KindLogin })
	return due, f.err
}

func (f *fakeStore) Sent(_ context.Context, id int64, reached int) error {
	f.sent[id] = reached
	return nil
}

type fakePlayers struct{ heard []string }

func (f *fakePlayers) BroadcastToAll(method string, data interface{}) {
	f.heard = append(f.heard, method+":"+data.(string))
}
func (f *fakePlayers) PlayingCount() int { return 7 }

func TestRound_SendsEachOnceAndKeepsLoginTexts(t *testing.T) {
	store := &fakeStore{sent: map[int64]int{}, due: []Message{{1, KindMiddle, "a"}, {2, KindChat, "b"}, {0, KindLogin, "c"}}}
	players := &fakePlayers{}
	service := NewService(store, players, zap.NewNop())
	if service.LoginTexts() != nil {
		t.Fatal("texts before the first round")
	}
	for range 3 {
		if err := service.Round(context.Background()); err != nil {
			t.Fatal(err)
		}
	}
	if !slices.Equal(players.heard, []string{"onSystemMidMsg:a", "onSystemSay:b"}) || store.sent[1] != 7 || store.sent[2] != 7 {
		t.Fatalf("heard %v, sent %v", players.heard, store.sent)
	}
	if !slices.Equal(service.LoginTexts(), []string{"c"}) {
		t.Fatalf("login %v", service.LoginTexts())
	}
	store.err = errors.New("down")
	if service.Round(context.Background()) == nil || len(service.LoginTexts()) != 1 {
		t.Fatal("a failed round must be reported and keep the login texts")
	}
	store.err, store.due = nil, nil
	if err := service.Round(context.Background()); err != nil || len(service.LoginTexts()) != 0 {
		t.Fatal("a cancelled login text stayed")
	}
}
