// Open-sourced by BaoLT

// Adds runes to the bag of their own kind: kind 1 belongs to the character, kind 2 to
// the pet. One rune from an opened bag, or many from an exchange in a single save.
package rune

import (
	"context"
	"strconv"
)

func bagTypeForKind(kind int) int {
	if kind == runeKindPet {
		return BagTypePet
	}
	return BagTypeCha
}

func (s *Service) putRune(bag *RuneBag, runeID, count int) error {
	tpl := s.gameData.GetDecoRune(runeID)
	if tpl == nil {
		return ErrRuneNoGameData
	}
	target := *bagByType(bag, bagTypeForKind(tpl.Kind))
	for key, slot := range target {
		if slot.R == runeID {
			slot.N += count
			target[key] = slot
			return nil
		}
	}
	pos := firstFreeBagPos(target)
	if pos < 0 {
		return ErrBagFull
	}
	target[strconv.Itoa(pos)] = RuneSlot{N: count, R: runeID}
	return nil
}

func (s *Service) GrantRune(ctx context.Context, charID int64, runeID int) (interface{}, error) {
	if s.gameData == nil {
		return nil, ErrRuneNoGameData
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	bag, err := s.GetRuneBag(ctx, charID)
	if err != nil {
		return nil, err
	}
	if err := s.putRune(&bag, runeID, 1); err != nil {
		return nil, err
	}
	if err := s.SaveRuneBag(ctx, charID, bag); err != nil {
		return nil, err
	}
	return RuneBagToWire(bag), nil
}

func (s *Service) Exp(ctx context.Context, charID int64) (int, error) {
	if s.charProvider == nil {
		return 0, ErrRuneNoCharProv
	}
	return s.charProvider.GetRuneExp(ctx, charID)
}

func (s *Service) ownBag(runeID, asked int) int {
	if s.gameData == nil {
		return asked
	}
	if tpl := s.gameData.GetDecoRune(runeID); tpl != nil {
		return bagTypeForKind(tpl.Kind)
	}
	return asked
}

func (s *Service) checkRoom(ctx context.Context, charID int64, bagType int) error {
	bag, err := s.GetRuneBag(ctx, charID)
	if err != nil {
		return err
	}
	target := bagByType(&bag, bagType)
	if target == nil || firstFreeBagPos(*target) < 0 {
		return ErrBagFull
	}
	return nil
}
