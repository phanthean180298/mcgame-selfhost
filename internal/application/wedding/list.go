// Open-sourced by BaoLT

// Reading the bookings. Bookings whose time is over are removed on the way.
package wedding

import (
	"context"
	"encoding/json"
	"sort"
)

func (s *Service) halls(ctx context.Context) ([]Hall, error) {
	halls := []Hall{}
	over := []int64{}
	err := s.store.LoadHalls(ctx, func(data []byte) error {
		var hall Hall
		if err := json.Unmarshal(data, &hall); err != nil {
			return err
		}
		if hall.Closed(s.now()) {
			over = append(over, hall.MarriageID)
			return nil
		}
		halls = append(halls, hall)
		return nil
	})
	if err != nil {
		return nil, err
	}
	for _, id := range over {
		if err := s.store.DeleteHall(ctx, id); err != nil {
			return nil, err
		}
	}
	sort.Slice(halls, func(i, j int) bool { return halls[i].Date < halls[j].Date })
	return halls, nil
}

func find(halls []Hall, characterID int64) (Hall, bool) {
	for _, hall := range halls {
		if hall.Has(characterID) {
			return hall, true
		}
	}
	return Hall{}, false
}
