// Open-sourced by BaoLT

// Bookings and weddings. All changes run one at a time, because two couples must not get one hall and
// one couple must not pay twice. The silver is taken first and given back when the wedding is refused.
package wedding

import (
	"context"
	"errors"
	"sync"
	"time"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/marriage"
	pkgerrors "mcgame-server/pkg/errors"
)

type Store interface {
	SaveHall(ctx context.Context, marriageID int64, hall any) error
	DeleteHall(ctx context.Context, marriageID int64) error
	LoadHalls(ctx context.Context, decode func([]byte) error) error
}

type Marriages interface {
	FindByPartner(ctx context.Context, characterID int64) (*marriage.MarriageRecord, error)
	IsWeddingHeld(ctx context.Context, marriageID int64) (bool, error)
	HoldWedding(ctx context.Context, marriageID int64, venue int) (bool, error)
}

type Characters interface {
	FindByID(ctx context.Context, id int64) (*character.Character, error)
	Update(ctx context.Context, char *character.Character) error
}

type Service struct {
	mu         sync.Mutex
	store      Store
	marriages  Marriages
	characters Characters
	now        func() time.Time
}

func NewService(store Store, marriages Marriages, characters Characters) *Service {
	return &Service{store: store, marriages: marriages, characters: characters, now: time.Now}
}

func (s *Service) Halls(ctx context.Context) ([]Hall, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.halls(ctx)
}

func (s *Service) Book(ctx context.Context, characterID int64, line, hour, minute, flag int) (Hall, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if line <= 0 || (flag != FlagFree && flag != FlagInvited) {
		return Hall{}, ErrInput
	}
	record, err := s.marriages.FindByPartner(ctx, characterID)
	if errors.Is(err, pkgerrors.ErrNotFound) {
		return Hall{}, ErrNotMarried
	}
	if err != nil {
		return Hall{}, err
	}
	held, err := s.marriages.IsWeddingHeld(ctx, record.ID)
	if err != nil {
		return Hall{}, err
	}
	if held {
		return Hall{}, ErrHeld
	}
	halls, err := s.halls(ctx)
	if err != nil {
		return Hall{}, err
	}
	if _, booked := find(halls, characterID); booked {
		return Hall{}, ErrBooked
	}
	start, err := startTime(s.now(), hour, minute)
	if err != nil {
		return Hall{}, err
	}
	if slotTaken(halls, line, start) {
		return Hall{}, ErrSlotTaken
	}
	hall := Hall{MarriageID: record.ID, CID: characterID, PID: record.Partner1ID, Line: line, Date: start.UnixMilli(), Flag: flag}
	if hall.PID == characterID {
		hall.PID = record.Partner2ID
	}
	booker, err := s.characters.FindByID(ctx, hall.CID)
	if err != nil {
		return Hall{}, err
	}
	partner, err := s.characters.FindByID(ctx, hall.PID)
	if err != nil {
		return Hall{}, err
	}
	hall.CName, hall.PName = booker.Name, partner.Name
	return hall, s.store.SaveHall(ctx, hall.MarriageID, hall)
}

func (s *Service) Cancel(ctx context.Context, characterID int64) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	hall, err := s.own(ctx, characterID)
	if err != nil {
		return err
	}
	if hall.Venue != 0 {
		return ErrHeld
	}
	return s.store.DeleteHall(ctx, hall.MarriageID)
}

func (s *Service) Hold(ctx context.Context, characterID int64, line, venue int, partnerHere bool) (Hall, int64, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	tier, known := TierOf(venue)
	if !known {
		return Hall{}, 0, ErrInput
	}
	hall, err := s.own(ctx, characterID)
	if err != nil {
		return Hall{}, 0, err
	}
	switch {
	case hall.Venue != 0:
		return Hall{}, 0, ErrHeld
	case !hall.Open(s.now()):
		return Hall{}, 0, ErrNotOpen
	case hall.Line != line:
		return Hall{}, 0, ErrWrongLine
	case !partnerHere:
		return Hall{}, 0, ErrPartnerAway
	}
	silver, err := s.addSilver(ctx, characterID, -tier.Silver)
	if err != nil {
		return Hall{}, 0, err
	}
	held, err := s.marriages.HoldWedding(ctx, hall.MarriageID, venue)
	if err == nil && !held {
		err = ErrHeld
	}
	if err != nil {
		_, refundErr := s.addSilver(ctx, characterID, tier.Silver)
		return Hall{}, 0, errors.Join(err, refundErr)
	}
	hall.Venue = venue
	return hall, silver, s.store.SaveHall(ctx, hall.MarriageID, hall)
}

func (s *Service) Enter(ctx context.Context, hostID, guestID int64, line int, hasInvitation func(templateID int) (bool, error)) (Hall, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	hall, err := s.own(ctx, hostID)
	if err != nil {
		return Hall{}, err
	}
	tier, held := TierOf(hall.Venue)
	if !held || !hall.Open(s.now()) {
		return Hall{}, ErrNotOpen
	}
	if hall.Line != line {
		return Hall{}, ErrWrongLine
	}
	if hall.Flag == FlagInvited && !hall.Has(guestID) {
		invited, err := hasInvitation(tier.Invitation)
		if err != nil {
			return Hall{}, err
		}
		if !invited {
			return Hall{}, ErrInvitation
		}
	}
	return hall, nil
}

func (s *Service) AskRings(ctx context.Context, characterID int64) (Hall, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	hall, err := s.own(ctx, characterID)
	if err != nil {
		return Hall{}, false, err
	}
	if hall.Asked || !hall.Open(s.now()) || hall.Venue == 0 {
		return hall, false, nil
	}
	hall.Asked = true
	return hall, true, s.store.SaveHall(ctx, hall.MarriageID, hall)
}

func (s *Service) AcceptRing(ctx context.Context, characterID int64) (Hall, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	hall, err := s.own(ctx, characterID)
	if err != nil {
		return Hall{}, false, err
	}
	if !hall.Asked || hall.Rings[characterID] || !hall.Open(s.now()) {
		return hall, false, nil
	}
	hall = hall.withRing(characterID)
	return hall, len(hall.Rings) == 2, s.store.SaveHall(ctx, hall.MarriageID, hall)
}

func (s *Service) own(ctx context.Context, characterID int64) (Hall, error) {
	halls, err := s.halls(ctx)
	if err != nil {
		return Hall{}, err
	}
	if hall, booked := find(halls, characterID); booked {
		return hall, nil
	}
	return Hall{}, ErrNotBooked
}

func (s *Service) addSilver(ctx context.Context, characterID, amount int64) (int64, error) {
	char, err := s.characters.FindByID(ctx, characterID)
	if err != nil {
		return 0, err
	}
	if char.Money+amount < 0 {
		return 0, ErrSilver
	}
	char.Money += amount
	if err := s.characters.Update(ctx, char); err != nil {
		char.Money -= amount
		return 0, err
	}
	return char.Money, nil
}
