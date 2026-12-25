// Sorts every active skill of players, magic weapons, couples and pets by what the server makes of it: nothing at all,
// a strike whose size is not written, or an effect. Needs MCGAME_SKILL_DUMP, writes audit.txt there.
package combat

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"

	domaincombat "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

const lastBattleKind = 24

func auditGroup(sk *models.SkillTemplate) string {
	kind := strings.Trim(sk.CreKind, " ")
	switch {
	case int(sk.Type) == 11 || int(sk.Kind) == 2:
		return ""
	case int(sk.UseEnv) == 5:
		return "weapon"
	case strings.Contains(sk.ReqClass, "@"):
		return "rebirth"
	case !strings.Contains(sk.ReqClass, "|100|") && sk.ReqClass != "":
		return "player"
	case kind != "" && kind != "0" && kind != "0.0":
		return "pet"
	default:
		return "other"
	}
}

func auditVerdict(info *domaincombat.SkillInfo, text string) string {
	rule := *info.Rule
	switch {
	case info.Support && info.Buff == nil && !rule.Heals() && rule.Cleanse == 0 && rule.DrainMP == 0 && rule.DrainSP == 0:
		return "NOTHING"
	case !info.Support && rule.MaxRate == 1 && !strings.Contains(text, "100%") && rule.Flat == 0 && rule.TargetMaxHP == 0:
		return "NOSIZE"
	default:
		return "ok"
	}
}

func TestSkillAudit(t *testing.T) {
	manager := loadMatrixData(t)
	getter := NewGamedataSkillAdapter(manager)
	out := &strings.Builder{}
	for _, sk := range manager.GetAllSkills() {
		if sk == nil || int(sk.Type) < 1 || int(sk.Type) > lastBattleKind {
			continue
		}
		group := auditGroup(sk)
		if group == "" {
			continue
		}
		info := getter.GetSkillInfo(int(sk.ID))
		text := strings.Join(strings.Fields(strings.ReplaceAll(sk.Description, `\n`, " ")), " ")
		state := "-"
		if info.Buff != nil {
			state = fmt.Sprintf("%+v", *info.Buff)
		}
		fmt.Fprintf(out, "%s\t%s\t%d\t%s\t%d\t%s\tt%d tt%d buff%d\t%s\t%+v\t%s\n", group, auditVerdict(info, text), int(sk.ID), strings.TrimSpace(sk.Name), int(sk.Level), sk.CodeName, int(sk.Type), int(sk.TargetType), int(sk.BuffID), text, *info.Rule, state)
	}
	if err := os.WriteFile(filepath.Join(os.Getenv("MCGAME_SKILL_DUMP"), "audit.txt"), []byte(out.String()), 0o600); err != nil {
		t.Fatal(err)
	}
}
