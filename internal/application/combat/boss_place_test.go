package combat

import "testing"

func TestLeaderFirst(t *testing.T) {
	member := func(id, mark, life int) NPCTemplateData {
		return NPCTemplateData{ID: id, BossFlag: mark, Life: life}
	}
	for name, test := range map[string]struct {
		troop []NPCTemplateData
		want  []int
	}{
		"boss named last":    {[]NPCTemplateData{member(1, 2, 9), member(2, 2, 9), member(3, 1, 100)}, []int{3, 1, 2}},
		"boss in between":    {[]NPCTemplateData{member(1, 0, 9), member(2, 1, 100), member(3, 0, 9)}, []int{2, 1, 3}},
		"boss already first": {[]NPCTemplateData{member(1, 1, 5), member(2, 2, 9)}, []int{1, 2}},
		"equal bosses":       {[]NPCTemplateData{member(1, 1, 5), member(2, 1, 5)}, []int{1, 2}},
		"strongest leads":    {[]NPCTemplateData{member(1, 1, 5), member(2, 1, 8), member(3, 2, 50)}, []int{2, 1, 3}},
		"no boss":            {[]NPCTemplateData{member(1, 0, 5), member(2, 0, 8)}, []int{1, 2}},
	} {
		got := leaderFirst(test.troop)
		for index, id := range test.want {
			if got[index].ID != id {
				t.Errorf("%s: place %d holds %d, want %d", name, index, got[index].ID, id)
			}
		}
	}
}
