// Passive skills must reach the stats: rows of the buff table, numbers from the text, highest level only.
package skill

import (
	"context"
	"encoding/json"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainskill "mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata/models"
)

func passiveService(t *testing.T, learned ...int) *Service {
	t.Helper()
	owned := make([]*domainskill.CharacterSkill, 0, len(learned))
	for _, id := range learned {
		owned = append(owned, &domainskill.CharacterSkill{ID: int64(id), CharacterID: 1, SkillID: id})
	}
	service := newNormalSkillTestService(t, &domainchar.Character{ID: 1, ClassID: 1, Level: 20}, newLifeSkillTestRepo(owned...))
	skills := []json.RawMessage{
		json.RawMessage(`{"id":1,"code_name":"guild","kind":2,"type":11,"level":1,"target_type":2,"buff_id":1}`),
		json.RawMessage(`{"id":2,"code_name":"guild","kind":2,"type":11,"level":2,"target_type":2,"buff_id":2}`),
		json.RawMessage(`{"id":3,"code_name":"SKILL111011","kind":2,"type":11,"level":10,"target_type":2,"buff_id":3}`),
		json.RawMessage(`{"id":4,"code_name":"SKILL115041","kind":2,"type":11,"level":10,"target_type":1,"buff_id":3}`),
		json.RawMessage(`{"id":5,"code_name":"SKILL115081","kind":2,"type":11,"level":10,"target_type":1,"buff_id":4}`),
		json.RawMessage(`{"id":6,"code_name":"active","kind":1,"type":4,"level":1,"target_type":2,"buff_id":1}`),
	}
	buffs := []json.RawMessage{
		json.RawMessage(`{"id":1,"percent_flag":0,"prop1":4,"prop_num1":100}`),
		json.RawMessage(`{"id":2,"percent_flag":0,"prop1":4,"prop_num1":3500}`),
		json.RawMessage(`{"id":3,"percent_flag":1}`),
		json.RawMessage(`{"id":4,"percent_flag":1,"prop1":25,"prop_num1":29}`),
	}
	for table, rows := range map[string][]json.RawMessage{models.TableSkill: skills, models.TableBuff: buffs} {
		if err := service.gameData.GetCache().LoadTable(table, rows); err != nil {
			t.Fatal(err)
		}
	}
	return service
}

func TestLearnedPassivesRaiseTheCharacter(t *testing.T) {
	got := passiveService(t, 1, 2, 3, 4, 5, 6).AggregateCharacterStatBonuses(context.Background(), 1)
	if got.Flat[domainchar.PropAttack] != 3500 || got.Flat[domainchar.PropMaxHP] != 20000 {
		t.Fatalf("flat %v", got.Flat)
	}
	if got.Percent[domainchar.PropDefense] != 50 || got.Percent[domainchar.PropAttack] != 40 || got.Percent[domainchar.PropSpeed] != 40 {
		t.Fatalf("percent %v", got.Percent)
	}
	if got.Float[domainchar.PropDebuffResist] != 0 || got.Percent[domainchar.PropMaxMP] != 0 {
		t.Fatalf("pet lines reached the owner: %v %v", got.Float, got.Percent)
	}
}

func TestHunterPassivesReachThePet(t *testing.T) {
	got := passiveService(t, 2, 3, 4, 5).PetPassivePercents(context.Background(), 1)
	if len(got) != 4 || got[propAttack] != 40 || got[propMagicAttack] != 40 || got[propSpeed] != 40 || got[propDebuffResist] != 50 {
		t.Fatalf("pet lines %v", got)
	}
}
