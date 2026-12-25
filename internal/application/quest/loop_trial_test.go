package quest

import "testing"

func TestLoopTrialNpcQuest(t *testing.T) {
	service := &Service{}
	for npcID, want := range map[int]int{1152: 7532, 1157: 7537} {
		if got, ok := service.LoopTrialNpcQuest(npcID); !ok || got != want {
			t.Fatalf("npc %d: got %d %v, want %d", npcID, got, ok, want)
		}
	}
	if _, ok := service.LoopTrialNpcQuest(1173); ok {
		t.Fatal("a loop boss is no clan champion")
	}
}
