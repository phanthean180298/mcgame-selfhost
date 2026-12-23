// Open-sourced by BaoLT

// Engraving (Khắc Ấn). It is not a medal the player puts on: it wakes up by itself when
// the five worn medals of the pet side (1001-1005) or of the character side (2001-2005)
// are the five of one row of the client's list. The rows sit in the medal table with the
// engraving slot (1006 or 2006) and the basic ids in join_tid. The level of the engraving
// is the lowest level among the five medals; level 0 medals wake nothing.
package medal

import (
	"context"
	"slices"
	"strconv"
	"strings"
)

const wornPerSide = 5

type LevelFinder func(ctx context.Context, charID int64) (int, error)

func (s *Service) SetLevelFinder(finder LevelFinder) {
	s.levels = finder
}

func (s *Service) checkWearable(ctx context.Context, charID int64, tid, sid int) error {
	if !isEquipSlot(sid) {
		return nil
	}
	template := s.gameData.GetMedal(tid)
	if template == nil {
		return ErrUnknownMedal
	}
	if int(template.Sid) != sid {
		return ErrWrongPlace
	}
	if s.levels == nil {
		return nil
	}
	level, err := s.levels(ctx, charID)
	if err != nil {
		return err
	}
	if level < int(template.Clevel) {
		return ErrLowLevel
	}
	return nil
}

func (s *Service) refreshEngraving(state *State) {
	state.PetBuffT = s.engraving(state, petEquipMin, petEngrave)
	state.CharBuffT = s.engraving(state, charEquipMin, charEngrave)
}

func (s *Service) engraving(state *State, first, engraveSid int) int {
	basics := make([]int, 0, wornPerSide)
	lowest := 0
	for sid := first; sid < first+wornPerSide; sid++ {
		medal := s.medal(state.Bag[sid].T)
		if medal == nil {
			return 0
		}
		if level := int(medal.level); len(basics) == 0 || level < lowest {
			lowest = level
		}
		basics = append(basics, int(medal.basicTid))
	}
	slices.Sort(basics)
	for _, row := range s.gameData.MedalsForSlot(engraveSid) {
		if int(row.Level) == lowest && slices.Equal(joinIDs(row.JoinTid), basics) {
			return int(row.ID)
		}
	}
	return 0
}

func joinIDs(raw string) []int {
	ids := make([]int, 0, wornPerSide)
	for _, part := range strings.Split(raw, "|") {
		if id, err := strconv.Atoi(strings.TrimSpace(part)); err == nil {
			ids = append(ids, id)
		}
	}
	slices.Sort(ids)
	return ids
}
