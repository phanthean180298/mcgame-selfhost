// The icon of a title that a thing just gave, for the row of long buffs.
package item

import "context"

type titleIcons interface {
	TimedIcon(ctx context.Context, characterID int64, titleID int) (map[string]any, error)
}

func (s *Service) TimedIcon(ctx context.Context, characterID int64, titleID int) (map[string]any, error) {
	if icons, ok := s.titleService.(titleIcons); ok {
		return icons.TimedIcon(ctx, characterID, titleID)
	}
	return nil, nil
}
