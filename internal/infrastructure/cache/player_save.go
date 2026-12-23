// Saving cached players to Postgres. One save is one transaction: either every changed record of
// the character is stored or none, and the marks are cleared only after the commit. A failed save
// keeps the player in the cache so the next tick or the shutdown save tries again.
package cache

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"time"

	"mcgame-server/internal/application/center"
	"mcgame-server/internal/domain/audit"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/metrics"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const stagedSlotIndexBase = -1000000

type Transactor interface {
	WithTx(ctx context.Context, fn func(context.Context) error) error
}

func (c *PlayerCache) SetTransactor(transactor Transactor) {
	c.transactor = transactor
}

func withDefaultReason(ctx context.Context, reason string) context.Context {
	if audit.Reason(ctx) != "" {
		return ctx
	}
	return audit.WithReason(ctx, reason)
}

func (c *PlayerCache) SavePlayer(ctx context.Context, charID int64) error {
	c.mu.RLock()
	data, ok := c.activeSessions[charID]
	c.mu.RUnlock()

	if !ok || !data.IsDirty() {
		return nil
	}

	if err := c.saveToRedis(ctx, data); err != nil {
		c.logger.Warn("Failed to update Redis cache", zap.Int64("character_id", charID), zap.Error(err))
	}

	return c.persistPlayerData(ctx, data)
}

func (c *PlayerCache) SaveAndEvict(ctx context.Context, charID int64) error {
	ctx = withDefaultReason(ctx, "disconnect")
	c.mu.Lock()
	data, ok := c.activeSessions[charID]
	if ok {
		data.evictAfterSave = true
	}
	c.mu.Unlock()
	if !ok {
		return nil
	}

	if err := c.persistPlayerData(ctx, data); err != nil {
		c.logger.Error("Failed to persist player data on eviction, keeping it in memory to retry",
			zap.Int64("character_id", charID),
			zap.Error(err))
		return err
	}

	c.evictSaved(ctx, data)
	return nil
}

func (c *PlayerCache) evictSaved(ctx context.Context, data *PlayerData) {
	charID := data.CharacterID

	c.mu.Lock()
	evict := data.evictAfterSave && c.activeSessions[charID] == data && !data.IsDirty()
	if evict {
		delete(c.activeSessions, charID)
	}
	c.mu.Unlock()
	if !evict {
		return
	}

	if err := c.deleteFromRedis(ctx, charID); err != nil {
		c.logger.Warn("Failed to delete player data from Redis",
			zap.Int64("character_id", charID),
			zap.Error(err))
	}
	c.logger.Info("Player data saved and evicted from cache",
		zap.Int64("character_id", charID))
}

func (c *PlayerCache) SaveAllDirty(ctx context.Context) (*center.SaveStats, error) {
	ctx = withDefaultReason(ctx, "periodic")
	c.mu.RLock()
	sessions := make([]*PlayerData, 0, len(c.activeSessions))
	for _, data := range c.activeSessions {
		sessions = append(sessions, data)
	}
	c.mu.RUnlock()

	stats := &center.SaveStats{TotalCached: len(sessions)}
	for _, data := range sessions {
		if data.IsDirty() {
			stats.DirtyCount++
			if err := c.saveToRedis(ctx, data); err != nil {
				c.logger.Warn("Failed to update Redis cache during SaveAllDirty",
					zap.Int64("character_id", data.CharacterID),
					zap.Error(err))
			}
			if err := c.persistPlayerData(ctx, data); err != nil {
				c.logger.Error("Failed to persist player data",
					zap.Int64("character_id", data.CharacterID),
					zap.Error(err))
				continue
			}
			stats.SavedCount++
		}
		c.evictSaved(ctx, data)
	}

	return stats, nil
}

func (c *PlayerCache) persistPlayerData(ctx context.Context, data *PlayerData) error {
	data.saveMu.Lock()
	defer data.saveMu.Unlock()
	return c.persistLocked(ctx, data)
}

func (c *PlayerCache) persistLocked(ctx context.Context, data *PlayerData) error {
	if !data.IsDirty() {
		return nil
	}

	start := time.Now()
	snapshot := data.GetDirtySnapshot()
	write := func(ctx context.Context) error { return c.writeSnapshot(ctx, snapshot) }

	var err error
	if c.transactor != nil {
		err = c.transactor.WithTx(ctx, write)
	} else {
		err = write(ctx)
	}
	if err != nil {
		metrics.SaveFailuresTotal.Inc()
		return fmt.Errorf("failed to persist character %d: %w", data.CharacterID, err)
	}

	data.Acknowledge(snapshot)
	metrics.SaveDuration.Observe(time.Since(start).Seconds())
	return nil
}

func (c *PlayerCache) writeSnapshot(ctx context.Context, snapshot *DirtySnapshot) error {
	if snapshot.DirtyChar && snapshot.Character != nil {
		if err := c.charRepo.Update(ctx, snapshot.Character); err != nil {
			return err
		}
	}
	if err := c.writeItems(ctx, snapshot); err != nil {
		return err
	}

	for id, sk := range snapshot.DirtySkills {
		if err := c.ignoreGone("skill", id, c.skillRepo.Update(ctx, sk)); err != nil {
			return err
		}
	}
	for id, pt := range snapshot.DirtyPets {
		if err := c.ignoreGone("pet", id, c.petRepo.Save(ctx, pt)); err != nil {
			return err
		}
	}
	for id, q := range snapshot.DirtyQuests {
		if err := c.ignoreGone("quest", id, c.questRepo.Update(ctx, q)); err != nil {
			return err
		}
	}

	if err := c.deleteEach(ctx, "skill", snapshot.DeletedSkills, c.skillRepo.Delete); err != nil {
		return err
	}
	if err := c.deleteEach(ctx, "pet", snapshot.DeletedPets, c.petRepo.Delete); err != nil {
		return err
	}
	return c.deleteEach(ctx, "quest", snapshot.DeletedQuests, c.questRepo.Delete)
}

func (c *PlayerCache) writeItems(ctx context.Context, snapshot *DirtySnapshot) error {
	items := sortedDirtyItems(snapshot.DirtyItems)
	if err := c.stageDirtyItemMoves(ctx, items); err != nil {
		return err
	}
	if err := c.deleteEach(ctx, "item", snapshot.DeletedItems, c.itemRepo.Delete); err != nil {
		return err
	}
	for _, it := range items {
		if err := c.ignoreGone("item", it.ID, c.itemRepo.Update(ctx, it)); err != nil {
			return err
		}
	}
	return nil
}

func (c *PlayerCache) stageDirtyItemMoves(ctx context.Context, items []*item.Item) error {
	for index, it := range items {
		stored, err := c.itemRepo.FindByID(ctx, it.ID)
		if err := c.ignoreGone("item", it.ID, err); err != nil {
			return err
		}
		if stored == nil || (stored.SlotType == it.SlotType && stored.SlotIndex == it.SlotIndex) {
			continue
		}

		staged := *it
		staged.SlotIndex = stagedSlotIndexBase - index
		if err := c.itemRepo.Update(ctx, &staged); err != nil {
			return fmt.Errorf("failed to stage item %d: %w", it.ID, err)
		}
	}
	return nil
}

func (c *PlayerCache) deleteEach(ctx context.Context, kind string, ids []int64, remove func(context.Context, int64) error) error {
	for _, id := range ids {
		if err := c.ignoreGone(kind, id, remove(ctx, id)); err != nil {
			return err
		}
	}
	return nil
}

func (c *PlayerCache) ignoreGone(kind string, id int64, err error) error {
	if err == nil {
		return nil
	}
	if errors.Is(err, pkgerrors.ErrNotFound) || errors.Is(err, pkgerrors.ErrItemNotFound) {
		c.logger.Warn("Record is no longer in the database",
			zap.String("kind", kind),
			zap.Int64("id", id))
		return nil
	}
	return fmt.Errorf("%s %d: %w", kind, id, err)
}

func sortedDirtyItems(dirtyItems map[int64]*item.Item) []*item.Item {
	items := make([]*item.Item, 0, len(dirtyItems))
	for _, it := range dirtyItems {
		items = append(items, it)
	}

	sort.Slice(items, func(i, j int) bool {
		if items[i].SlotType != items[j].SlotType {
			return items[i].SlotType < items[j].SlotType
		}
		if items[i].SlotIndex != items[j].SlotIndex {
			return items[i].SlotIndex < items[j].SlotIndex
		}
		return items[i].ID < items[j].ID
	})

	return items
}
