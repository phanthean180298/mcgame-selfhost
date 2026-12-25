// Checks on the tables as they come out of the original data.
package gamedata

import (
	"encoding/json"
	"testing"

	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestOnlyAnswerableQuestionsAreAsked(t *testing.T) {
	cache := NewCache(zap.NewNop())
	err := cache.LoadTable(models.TableAnswer, []json.RawMessage{
		json.RawMessage(`{"id":4528,"a":"2005","b":"2006","c":"2007","d":"2008","r":"c"}`),
		json.RawMessage(`{"id":3075,"a":"Blizzard","c":"Ubi Soft","d":"Nintendo","r":"B"}`),
		json.RawMessage(`{"id":44,"r":"B"}`),
	})
	if err != nil {
		t.Fatal(err)
	}
	if ids := cache.AnswerIDs(); len(ids) != 1 || ids[0] != 4528 {
		t.Fatalf("asked %v, want only 4528", ids)
	}
	if right := cache.GetAnswer(4528).R; right != "C" {
		t.Fatalf("right answer %q", right)
	}
}
