// DirtySnapshot is what one save writes: copies of the changed records with the version of each
// change. Acknowledge clears only what was written and has not changed since.
package cache

import (
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/quest"
	"mcgame-server/internal/domain/skill"
)

type DirtySnapshot struct {
	Character     *character.Character
	DirtyChar     bool
	DirtyItems    map[int64]*item.Item
	DirtySkills   map[int64]*skill.CharacterSkill
	DirtyPets     map[int64]*pet.Pet
	DirtyQuests   map[int64]*quest.QuestProgress
	DeletedItems  []int64
	DeletedSkills []int64
	DeletedPets   []int64
	DeletedQuests []int64

	charVersion   uint64
	itemVersions  map[int64]uint64
	skillVersions map[int64]uint64
	petVersions   map[int64]uint64
	questVersions map[int64]uint64
}

func (p *PlayerData) GetDirtySnapshot() *DirtySnapshot {
	p.mu.RLock()
	defer p.mu.RUnlock()

	return &DirtySnapshot{
		Character:     copyOf(p.Character),
		DirtyChar:     p.dirtyChar != 0,
		DirtyItems:    copyDirty(p.Items, p.dirtyItems),
		DirtySkills:   copyDirty(p.Skills, p.dirtySkills),
		DirtyPets:     copyDirty(p.Pets, p.dirtyPets),
		DirtyQuests:   copyDirty(p.Quests, p.dirtyQuests),
		DeletedItems:  append([]int64{}, p.deletedItems...),
		DeletedSkills: append([]int64{}, p.deletedSkills...),
		DeletedPets:   append([]int64{}, p.deletedPets...),
		DeletedQuests: append([]int64{}, p.deletedQuests...),
		charVersion:   p.dirtyChar,
		itemVersions:  copyVersions(p.dirtyItems),
		skillVersions: copyVersions(p.dirtySkills),
		petVersions:   copyVersions(p.dirtyPets),
		questVersions: copyVersions(p.dirtyQuests),
	}
}

func (p *PlayerData) Acknowledge(s *DirtySnapshot) {
	p.mu.Lock()
	defer p.mu.Unlock()

	if s.DirtyChar {
		p.storedWallet = walletOf(s.Character)
	}
	if p.dirtyChar == s.charVersion {
		p.dirtyChar = 0
	}
	clearWritten(p.dirtyItems, s.itemVersions)
	clearWritten(p.dirtySkills, s.skillVersions)
	clearWritten(p.dirtyPets, s.petVersions)
	clearWritten(p.dirtyQuests, s.questVersions)
	p.deletedItems = p.deletedItems[len(s.DeletedItems):]
	p.deletedSkills = p.deletedSkills[len(s.DeletedSkills):]
	p.deletedPets = p.deletedPets[len(s.DeletedPets):]
	p.deletedQuests = p.deletedQuests[len(s.DeletedQuests):]
}

func copyOf[T any](value *T) *T {
	if value == nil {
		return nil
	}
	copied := *value
	return &copied
}

func copyDirty[T any](all map[int64]*T, dirty map[int64]uint64) map[int64]*T {
	copies := make(map[int64]*T, len(dirty))
	for id := range dirty {
		if value, ok := all[id]; ok {
			copies[id] = copyOf(value)
		}
	}
	return copies
}

func copyVersions(dirty map[int64]uint64) map[int64]uint64 {
	versions := make(map[int64]uint64, len(dirty))
	for id, version := range dirty {
		versions[id] = version
	}
	return versions
}

func clearWritten(dirty, written map[int64]uint64) {
	for id, version := range written {
		if dirty[id] == version {
			delete(dirty, id)
		}
	}
}
