// Gathering with gloves: what a quest spot gives, how a spot runs out and returns, and the timing.
package npc

import (
	"testing"
	"time"

	"mcgame-server/internal/gamedata/models"
)

func TestQuestSpotGivesTheItemItsQuestNeeds(t *testing.T) {
	names := map[int]string{7200: "Ghi Chép Nghiên Cứu 1", 7202: "Ghi Chép Nghiên Cứu 2"}
	nameOf := func(id int) string { return names[id] }
	notes := []*models.QuestRequireTemplate{{ItemID: 7200, Type: 29}, {ItemID: 7202, Type: 29}}

	tests := map[string]struct {
		npc   models.NpcTemplate
		needs []*models.QuestRequireTemplate
		want  int
	}{
		"one need":       {models.NpcTemplate{Name: "Bảo Rương Cổ"}, []*models.QuestRequireTemplate{{ItemID: 295, Type: 29}}, 295},
		"same name":      {models.NpcTemplate{Name: "Ghi Chép Nghiên Cứu 2"}, notes, 7202},
		"no match":       {models.NpcTemplate{Name: "Khác"}, notes, 0},
		"monster is not": {models.NpcTemplate{}, []*models.QuestRequireTemplate{{ItemID: 12, Type: 3}}, 0},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			if got := questProductItem(&tt.npc, tt.needs, nameOf); got != tt.want {
				t.Fatalf("got %d, want %d", got, tt.want)
			}
		})
	}
}

func TestNPCQuestIDsReadsTheLeadingBar(t *testing.T) {
	if ids := npcQuestIDs(&models.NpcTemplate{Qid: "|1462"}); len(ids) != 1 || ids[0] != 1462 {
		t.Fatalf("got %v", ids)
	}
	if ids := npcQuestIDs(&models.NpcTemplate{}); len(ids) != 0 {
		t.Fatalf("got %v for no quest", ids)
	}
}

func TestProductPoolRunsOutAndComesBack(t *testing.T) {
	pool, now := newProductPool(), time.Now()
	spot := &models.NpcTemplate{ID: 1, Num: 2, Rf: 10}

	if left, ok := pool.take(spot, now); !ok || left != 1 {
		t.Fatalf("first take: %d %v", left, ok)
	}
	if left, ok := pool.take(spot, now); !ok || left != 0 {
		t.Fatalf("second take: %d %v", left, ok)
	}
	if _, ok := pool.take(spot, now.Add(9*time.Second)); ok {
		t.Fatal("an empty spot gave something")
	}
	if left := pool.remaining(spot, now.Add(10*time.Second)); left != 2 {
		t.Fatalf("after the return time: %d", left)
	}
	pool.putBack(spot, now)
	if left := pool.remaining(spot, now); left != 1 {
		t.Fatalf("after putting one back: %d", left)
	}

	endless := &models.NpcTemplate{ID: 2, Num: 10, Rf: -1}
	for range 20 {
		if left, ok := pool.take(endless, now); !ok || left != 10 {
			t.Fatalf("endless spot: %d %v", left, ok)
		}
	}
}

func TestToolTimes(t *testing.T) {
	if got := productWait(&models.EquiptTemplateTemplate{ProTime: 25}); got != 26*time.Second {
		t.Fatalf("glove wait %v", got)
	}
	for seconds, want := range map[float64]time.Duration{19: 19500 * time.Millisecond, 2: 5500 * time.Millisecond} {
		if got := fishingDelay(seconds); got != want {
			t.Fatalf("rod %v s: %v, want %v", seconds, got, want)
		}
	}
	if !gatherSucceeds(100, 99.99) || gatherSucceeds(70, 70) || !gatherSucceeds(70, 69.9) {
		t.Fatal("success rate is not a percentage")
	}
}

func TestANewTaskStopsTheOldOne(t *testing.T) {
	h := &Handler{gatherTasks: map[uint32]*gatherTask{}, productTasks: map[uint32]*productTask{}}
	first, second := &gatherTask{cancel: make(chan struct{})}, &gatherTask{cancel: make(chan struct{})}
	h.replaceGatherTask(1, first)
	h.replaceGatherTask(1, second)
	select {
	case <-first.cancel:
	default:
		t.Fatal("the first task still runs")
	}
	if h.completeGatherTask(1, first) || !h.completeGatherTask(1, second) {
		t.Fatal("only the newest task may finish")
	}

	gathering := &productTask{cancel: make(chan struct{})}
	h.replaceProductTask(1, gathering)
	h.replaceProductTask(1, nil)
	if _, open := <-gathering.cancel; open || len(h.productTasks) != 0 {
		t.Fatal("cancel left the task running")
	}
	h.finishProductTask(1, gathering)
}
