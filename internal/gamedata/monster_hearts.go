// Open-sourced by BaoLT

// Read access to the monster heart tables: hearts, heart combinations, vessels and their holes.
package gamedata

import "mcgame-server/internal/gamedata/models"

func (m *Manager) GetMonsterHeart(id int) *models.CreaturehHeartTemplate {
	m.cache.mu.RLock()
	defer m.cache.mu.RUnlock()
	return m.cache.creatureHeart[id]
}

func (m *Manager) GetHeartCombine(id int) *models.CreaturehCombineTemplate {
	m.cache.mu.RLock()
	defer m.cache.mu.RUnlock()
	return m.cache.creatureComb[id]
}

func (m *Manager) GetHeartVessel(id int) *models.CreaturehContainTemplate {
	m.cache.mu.RLock()
	defer m.cache.mu.RUnlock()
	return m.cache.creatureCont[id]
}

func (m *Manager) GetHeartHole(id int) *models.CreaturehPointTemplate {
	m.cache.mu.RLock()
	defer m.cache.mu.RUnlock()
	return m.cache.creaturePoint[id]
}
