// Open-sourced by BaoLT

package combat

import (
	"context"
	"encoding/json"
	"testing"

	domainskill "mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type stubTalents map[string]int

func (s stubTalents) TalentLevel(_ context.Context, _ int64, code string) int { return s[code] }

func (s *stubOwnership) GetAllSkills(context.Context, int64) ([]*domainskill.CharacterSkill, error) {
	owned := make([]*domainskill.CharacterSkill, 0, len(s.allow))
	for id := range s.allow {
		owned = append(owned, &domainskill.CharacterSkill{SkillID: id, Level: 2})
	}
	return owned, nil
}

func TestAwakenedSkillNeedsTheTalent(t *testing.T) {
	manager := gamedata.NewManager(nil, zap.NewNop())
	rows := []json.RawMessage{
		json.RawMessage(`{"id":1055,"code_name":"SKILL111001","ex_sid1":10102,"ex_sid2":-1,"ex_sid3":-1}`),
		json.RawMessage(`{"id":10102,"code_name":"SKILL1000101","ex_sid1":-1}`),
	}
	if err := manager.GetCache().LoadTable(models.TableSkill, rows); err != nil {
		t.Fatal(err)
	}
	h := &Handler{logger: zap.NewNop(), gameData: manager, skillOwnership: &stubOwnership{allow: map[int]bool{1055: true}}}

	h.talents = stubTalents{}
	if _, _, known := h.characterSkill(context.Background(), 7, 10102); known {
		t.Fatal("the awakened skill must be refused without the talent")
	}
	if _, id, known := h.characterSkill(context.Background(), 7, 1055); !known || id != 1055 {
		t.Fatalf("plain skill = %d known=%v, want 1055", id, known)
	}

	h.talents = stubTalents{"SKILL111001": 1}
	for _, sent := range []int{1055, 10102} {
		level, id, known := h.characterSkill(context.Background(), 7, sent)
		if !known || id != 10102 || level != 2 {
			t.Fatalf("sent %d gives skill %d level %d known=%v, want 10102 level 2", sent, id, level, known)
		}
	}
}

func TestLearnedSkillMayBeUsedAtALowerLevel(t *testing.T) {
	manager := gamedata.NewManager(nil, zap.NewNop())
	rows := []json.RawMessage{
		json.RawMessage(`{"id":1796,"code_name":"SKILL114001","level":8,"ex_sid1":-1}`),
		json.RawMessage(`{"id":1797,"code_name":"SKILL114001","level":9,"ex_sid1":-1}`),
		json.RawMessage(`{"id":1798,"code_name":"SKILL114001","level":10,"ex_sid1":-1}`),
		json.RawMessage(`{"id":1799,"code_name":"SKILL114041","level":1,"ex_sid1":-1}`),
		json.RawMessage(`{"id":1,"code_name":"","level":1,"ex_sid1":-1}`),
	}
	if err := manager.GetCache().LoadTable(models.TableSkill, rows); err != nil {
		t.Fatal(err)
	}
	h := &Handler{logger: zap.NewNop(), gameData: manager, skillOwnership: &stubOwnership{allow: map[int]bool{1797: true}}}
	if level, id, known := h.characterSkill(context.Background(), 7, 1796); !known || id != 1796 || level != 8 {
		t.Errorf("lower level gives skill %d level %d known=%v, want 1796 level 8", id, level, known)
	}
	for _, sent := range []int{1798, 1799, 1, 999} {
		if _, _, known := h.characterSkill(context.Background(), 7, sent); known {
			t.Errorf("skill %d must be refused: it is higher, of another family or unknown", sent)
		}
	}
}
