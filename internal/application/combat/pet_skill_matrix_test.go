package combat

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"go.uber.org/zap"

	domaincombat "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
)

const matrixHP = 1_000_000_000

func loadMatrixData(t *testing.T) *gamedata.Manager {
	t.Helper()
	dir := os.Getenv("MCGAME_SKILL_DUMP")
	if dir == "" {
		t.Skip("MCGAME_SKILL_DUMP is not set")
	}
	manager := gamedata.NewManager(nil, zap.NewNop())
	for table, file := range map[string]string{"TBL_SKILL": "skill.json", "TBL_BUFF": "buff.json"} {
		raw, err := os.ReadFile(filepath.Join(dir, file))
		if err != nil {
			t.Fatal(err)
		}
		var rows []json.RawMessage
		if err := json.Unmarshal(raw, &rows); err != nil {
			t.Fatal(err)
		}
		if err := manager.GetCache().LoadTable(table, rows); err != nil {
			t.Fatal(err)
		}
	}
	return manager
}

func matrixFighter(id string, side domaincombat.Side, position int) *domaincombat.Participant {
	p := domaincombat.NewParticipant(id, id, side, side == domaincombat.SideEnemy)
	p.Level, p.MaxHP, p.CurrentHP, p.MaxMP, p.CurrentMP = 80, matrixHP, matrixHP, 100000, 100000
	p.Attack, p.MagicAttack, p.Position, p.Speed = 10000, 10000, position, 10
	return p
}

func matrixRound(getter domaincombat.SkillGetter, sk *models.SkillTemplate) (string, error) {
	battle := domaincombat.NewBattle(domaincombat.BattleTypePVE, 1)
	pet := matrixFighter("15", domaincombat.SidePlayer, 15)
	pet.Speed = 1000
	owner := matrixFighter("10", domaincombat.SidePlayer, 10)
	owner.CurrentHP, pet.CurrentHP = matrixHP/2, matrixHP/2
	owner.EntityType, owner.EntityID = domaincombat.ParticipantTypeCharacter, 10
	pet.EntityType, pet.EntityID, pet.OwnerID = domaincombat.ParticipantTypePet, 15, 10
	battle.AddParticipant(pet)
	battle.AddParticipant(owner)
	for i := range 10 {
		battle.AddParticipant(matrixFighter(fmt.Sprint(i), domaincombat.SideEnemy, i))
	}
	battle.Start()
	processor := domaincombat.NewTurnProcessor(battle, getter)
	target := "2"
	if kind := int(sk.TargetType); kind == 8 || kind == 9 || kind == 1 || kind == 2 {
		target = "10"
	}
	processor.SetCommand(&domaincombat.BattleCommand{ActorID: "15", TargetID: target, ActionType: domaincombat.ClientActionSkill, SkillID: int(sk.ID), SkillLevel: 1})
	result := processor.ProcessRound()
	hits, damage, heal, strikes, states := map[string]bool{}, 0, 0, 0, []string{}
	for _, action := range result.Actions {
		if added, ok := action.TargetState["buffAdd"].(map[string]interface{}); ok {
			states = append(states, fmt.Sprintf("%s:%v", action.TargetID, added["id"]))
		}
		if action.ActorID != "15" || action.IsMiss {
			continue
		}
		if action.ActionType == domaincombat.ActionTypeSkill && action.Damage > 0 {
			damage += action.Damage
			strikes++
			hits[action.TargetID] = true
		} else if action.Damage < 0 {
			heal -= action.Damage
		}
	}
	statuses := []string{}
	for id := range battle.Participants {
		for _, effect := range battle.StatusManager.GetEffects(battle.Participants[id].ID) {
			statuses = append(statuses, fmt.Sprintf("%s:%d/%d", battle.Participants[id].ID, effect.Type, effect.Duration))
		}
	}
	each := 0.0
	if strikes > 0 {
		each = float64(damage) / float64(strikes) / 26000
	}
	return fmt.Sprintf("%d|%d|%.2f|%.1f|%s|%s", len(hits), strikes, each, float64(heal)*100/matrixHP, strings.Join(states, ","), strings.Join(statuses, ",")), nil
}

func TestPetSkillMatrix(t *testing.T) {
	manager := loadMatrixData(t)
	getter := NewGamedataSkillAdapter(manager)
	out := &strings.Builder{}
	for _, sk := range manager.GetAllSkills() {
		if sk == nil || sk.CreKind == "" || int(sk.Type) < 1 || int(sk.Type) > 10 {
			continue
		}
		line, err := matrixRound(getter, sk)
		if err != nil {
			t.Fatal(err)
		}
		text := strings.Join(strings.Fields(sk.Description), " ")
		fmt.Fprintf(out, "%d|%s|%s|%d|%d|%d|%s|%s\n", sk.ID, sk.Name, strings.ReplaceAll(sk.CreKind, "|", "/"), int(sk.Type), int(sk.TargetType), int(sk.BuffID), line, text)
	}
	if err := os.WriteFile(filepath.Join(os.Getenv("MCGAME_SKILL_DUMP"), "matrix.txt"), []byte(out.String()), 0o600); err != nil {
		t.Fatal(err)
	}
}
