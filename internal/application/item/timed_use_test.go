package item

import (
	"context"
	"testing"
	"time"

	domainitem "mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

func TestConsumeByTemplateIDs_TimedCharmStaysAndGoesFirst(t *testing.T) {
	repo := newItemServiceTestRepo()
	svc := NewService(repo, zap.NewNop())
	ctx := context.Background()
	add := func(template, slot int) *domainitem.Item {
		it := domainitem.NewItem(1, template, domainitem.ItemTypeConsumable, domainitem.SlotTypeBag, slot)
		if err := repo.Create(ctx, it); err != nil {
			t.Fatal(err)
		}
		return it
	}
	plain, week := add(1036, 0), add(1515, 1)
	for range 3 {
		used, id, err := svc.ConsumeItemByTemplateIDs(ctx, 1, []int{1036, 1515})
		if err != nil || id != 1515 || used.StackCount != 1 {
			t.Fatalf("used %+v (%d), err %v", used, id, err)
		}
	}
	old := repo.items[week.ID]
	old.Properties["t"] = "1000"
	if !old.IsTimeOver(time.Now()) {
		t.Fatal("not over")
	}
	used, id, err := svc.ConsumeItemByTemplateIDs(ctx, 1, []int{1036, 1515})
	if err != nil || id != 1036 || used.ID != plain.ID || used.StackCount != 0 {
		t.Fatalf("used %+v (%d), err %v", used, id, err)
	}
	if used, _, _ = svc.ConsumeItemByTemplateIDs(ctx, 1, []int{1036, 1515}); used != nil {
		t.Fatalf("an expired charm was used: %+v", used)
	}
}

func TestConsumeItemByID_TimedToolStaysUntilItsEnd(t *testing.T) {
	repo := newItemServiceTestRepo()
	svc := NewService(repo, zap.NewNop())
	ctx := context.Background()
	tool := domainitem.NewItem(1, 1480, domainitem.ItemTypeConsumable, domainitem.SlotTypeBag, 0)
	if err := repo.Create(ctx, tool); err != nil {
		t.Fatal(err)
	}
	if err := svc.ConsumeItemByID(ctx, 1, tool.ID); err != nil || repo.items[tool.ID] == nil {
		t.Fatalf("tool gone, err %v", err)
	}
	repo.items[tool.ID].Properties["t"] = "1000"
	if err := svc.ConsumeItemByID(ctx, 1, tool.ID); err == nil {
		t.Fatal("an expired tool was used")
	}
}
