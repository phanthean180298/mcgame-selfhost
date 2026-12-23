package ranking

import (
	"context"
	"errors"
	"testing"

	"go.uber.org/zap"
)

type fakeStore struct{ err error }

func (f *fakeStore) Board(_ context.Context, category string, _ int) ([]Entry, error) {
	return []Entry{{CharacterID: 1, Name: category}}, f.err
}

func TestBoard_KeepsThePreviousBoardsWhenARefreshFails(t *testing.T) {
	store := &fakeStore{}
	service := NewService(store, zap.NewNop())
	if service.Board("exp") != nil {
		t.Fatal("a board exists before the first refresh")
	}
	if err := service.Refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	store.err = errors.New("down")
	if err := service.Refresh(context.Background()); err == nil {
		t.Fatal("the error was hidden")
	}
	if board := service.Board("money"); len(board) != 1 || board[0].Name != "money" {
		t.Fatalf("board %v", board)
	}
}
