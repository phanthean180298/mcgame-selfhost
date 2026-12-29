package postgres

import (
	"context"
	"testing"
	"time"

	"mcgame-server/internal/domain/petarena"
)

const keptFilms = 20

func TestSaveBattle_KeepsTheFilmsOfTheLastFights(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		attacker, _ := seedTrader(t, ctx, db, "zz_arena_a", 0)
		defender, _ := seedTrader(t, ctx, db, "zz_arena_b", 0)
		repo := NewPetArenaRepository(db)
		start := time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)
		save := func(from, against int64, minute int, film *petarena.Film) int64 {
			battle := &petarena.ArenaBattle{
				AttackerID: from, DefenderID: against, WinnerID: &from, Film: film,
				Season: 1, CreatedAt: start.Add(time.Duration(minute) * time.Minute),
			}
			if err := repo.SaveBattle(ctx, battle); err != nil {
				t.Fatal(err)
			}
			return battle.ID
		}
		film := &petarena.Film{
			Opening: map[string]interface{}{"cList": map[string]interface{}{"15": map[string]interface{}{"name": "Phượng"}}},
			Steps:   []interface{}{[]map[string]interface{}{{"sid": 15, "tid": 5}}, []map[string]interface{}{{"end": true}}},
		}
		other := save(defender, attacker, 0, film)
		ids := []int64{}
		for fight := range keptFilms + 5 {
			ids = append(ids, save(attacker, defender, fight+1, film))
		}
		for index, id := range append(ids, other) {
			battle, err := repo.GetBattle(ctx, id)
			if err != nil {
				t.Fatal(err)
			}
			if hasFilm := battle.Film != nil; hasFilm != (index >= 5) {
				t.Errorf("fight %d: film kept %v", index, hasFilm)
			}
		}
		battle, err := repo.GetBattle(ctx, ids[len(ids)-1])
		if err != nil || len(battle.Film.Steps) != 2 {
			t.Fatalf("film read back: %+v, %v", battle, err)
		}
		last, _ := battle.Film.Steps[1].([]interface{})
		if mark, _ := last[0].(map[string]interface{}); mark["end"] != true {
			t.Fatalf("end mark: %v", last)
		}
	})
}
