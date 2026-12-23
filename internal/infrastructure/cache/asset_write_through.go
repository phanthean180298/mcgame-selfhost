// Write-through for assets. After every RPC the player is saved at once when currency or items
// changed, so a crash cannot give back something already spent. The cost and the reward made by one
// RPC are stored by the same transaction. Everything else still waits for the periodic save.
package cache

import (
	"context"
	"slices"

	"mcgame-server/internal/domain/character"

	"go.uber.org/zap"
)

func walletOf(char *character.Character) []int64 {
	if char == nil {
		return nil
	}
	accessors := character.GameKVCurrencyAccessors()
	wallet := make([]int64, 0, len(accessors)+4)
	wallet = append(wallet, char.Money, char.MoneyBind, char.Gold, char.GoldBind)
	for _, a := range accessors {
		wallet = append(wallet, a.Get(char))
	}
	return wallet
}

func (p *PlayerData) assetsChanged() bool {
	p.mu.RLock()
	defer p.mu.RUnlock()
	if len(p.dirtyItems) > 0 || len(p.deletedItems) > 0 {
		return true
	}
	return p.dirtyChar != 0 && !slices.Equal(walletOf(p.Character), p.storedWallet)
}

func (c *PlayerCache) SaveChangedAssets(ctx context.Context, charID int64) {
	data := c.GetPlayer(charID)
	if data == nil || !data.assetsChanged() {
		return
	}
	if err := c.persistPlayerData(ctx, data); err != nil {
		c.logger.Error("Currency or item change is not stored yet, will retry",
			zap.Int64("character_id", charID),
			zap.Error(err))
	}
}
