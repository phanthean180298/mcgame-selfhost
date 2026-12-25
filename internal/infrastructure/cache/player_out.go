// Work on the stored data of a player who is out of the game, such as going back to an older copy.
// While it runs the player cannot be loaded, and it does not start while a load is under way:
// otherwise the server would keep the old data in memory and write it back over the new.
package cache

import (
	"context"
	"errors"
)

var (
	ErrPlayerInGame  = errors.New("the player is in the game")
	ErrPlayerKeptOut = errors.New("the player's data is being restored")
)

func (c *PlayerCache) SetBeforeLoad(hook func(ctx context.Context, charID int64)) {
	c.beforeLoad = hook
}

func (c *PlayerCache) beginLoad(charID int64) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.keptOut[charID] {
		return ErrPlayerKeptOut
	}
	c.loading[charID]++
	return nil
}

func (c *PlayerCache) endLoad(charID int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.loading[charID]--; c.loading[charID] <= 0 {
		delete(c.loading, charID)
	}
}

func (c *PlayerCache) RunWhileOut(ctx context.Context, charID int64, work func(ctx context.Context) error) error {
	c.mu.Lock()
	if c.activeSessions[charID] != nil || c.loading[charID] > 0 || c.keptOut[charID] {
		c.mu.Unlock()
		return ErrPlayerInGame
	}
	c.keptOut[charID] = true
	c.mu.Unlock()
	defer func() {
		c.mu.Lock()
		delete(c.keptOut, charID)
		c.mu.Unlock()
	}()

	if err := work(ctx); err != nil {
		return err
	}
	return c.dropStored(ctx, charID)
}
