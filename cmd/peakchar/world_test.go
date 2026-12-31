// The tool must see a character as strong as the server does: the highest life of PeakXaThu (176) against the life the server
// wrote in its newest fight log. Without titles the tool once read 7,568,638 where the server had 13,897,585. It only
// reads, and runs when MCGAME_TEST_PEAK_LIFE=1 and the database settings of the server are set. When it fails, first
// look whether the character was changed after its last fight.
package main

import (
	"context"
	"errors"
	"os"
	"testing"

	"github.com/jackc/pgx/v5"
	"go.uber.org/zap"
)

const (
	measuredCharacter = 176
	lifeInNewestFight = `select (p->>'maxHp')::int from player.battle_logs b, jsonb_array_elements(b.participants) p
		where b.participants @> jsonb_build_array(jsonb_build_object('id', $1::bigint::text)) and p->>'id' = $1::bigint::text
		order by b.id desc limit 1`
)

func TestLifeMatchesTheServer(t *testing.T) {
	if os.Getenv("MCGAME_TEST_PEAK_LIFE") == "" {
		t.Skip("needs MCGAME_TEST_PEAK_LIFE=1 and the database of the server")
	}
	ctx := context.Background()
	w, err := openWorld(ctx, zap.NewNop())
	if err != nil {
		t.Fatal(err)
	}
	defer w.db.Close()
	var want int
	err = w.db.Pool().QueryRow(ctx, lifeInNewestFight, measuredCharacter).Scan(&want)
	if errors.Is(err, pgx.ErrNoRows) {
		t.Skip("the character has no fight log")
	}
	if err != nil {
		t.Fatal(err)
	}

	got, err := w.effective(ctx, measuredCharacter)

	if err != nil {
		t.Fatal(err)
	}
	if got.MaxHP != want {
		t.Fatalf("life in the tool %d, in the newest fight on the server %d", got.MaxHP, want)
	}
}
