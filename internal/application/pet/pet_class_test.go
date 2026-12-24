// A divine beast has class_ids 10 but keeps its own class_id, and the client looks at class_id for books and gear.
package pet

import (
	"testing"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestDivineBeastReadsTheBooksOfItsOwnClass(t *testing.T) {
	service := NewService(nil, zap.NewNop())
	divine := &domainpet.Pet{Level: 160, CreatureData: map[string]interface{}{"classId": "4", "classIds": 10, "qLevel": 3}}
	books := map[string]struct {
		book models.ItemTemplateTemplate
		want bool
	}{
		"own class":     {models.ItemTemplateTemplate{ReqClass: "|4|", ProplNum: 2}, true},
		"every class":   {models.ItemTemplateTemplate{ReqClass: "|1|2|3|4|5|6|", ProplNum: 3}, true},
		"other class":   {models.ItemTemplateTemplate{ReqClass: "|3|", ProplNum: 1}, false},
		"quality above": {models.ItemTemplateTemplate{ReqClass: "|4|", ProplNum: 4}, false},
	}
	for name, c := range books {
		if got := service.petCanReadBook(divine, &c.book); got != c.want {
			t.Errorf("%s: got %v, want %v", name, got, c.want)
		}
	}
	gear := &models.EquiptTemplateTemplate{ReqLevel: 160, ReqClass: "|1|2|3|4|5|6|"}
	if !petCanEquipTemplate(divine, gear, service.petSkillClassID(divine)) {
		t.Error("a divine beast must wear common pet gear")
	}
}
