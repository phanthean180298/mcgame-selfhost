// The bounty board (CallBoardPanel). Ten bounties hang there each day; a banner replaces them, four
// times a day, so at most 50 can be taken in a day, and the owner made 50 the fixed limit. A taken bounty leaves its place empty until the next day or the next banner, so the
// places never shift. The color of a bounty multiplies its experience and money.
// The original does not tell the color of the daily bounties nor the odds of the plain banner:
// the daily ones are white, and mixedColors is provisional (docs/memory/missing-original-numbers.md).
// Most bounties promise a bounty token and two random materials in their text only. The token is given;
// the materials are left out, because neither their list nor their odds are known.
package quest

import (
	"context"
	"errors"
	"maps"
	"math/rand"
	"slices"
	"time"

	"go.uber.org/zap"

	pkgitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/gamedata/predef"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	boardPlaces  = 10
	takenPerDay  = 50
	takenKind    = "xuanshang_taken"
	mixedBanner  = 0
	maxOwnQuests = 25
	bountyToken  = 1407
	itemTable    = 29
)

var (
	ErrBountyLimit  = errors.New("số lần làm mới hôm nay đã hết")
	ErrBountyBanner = errors.New("không có lệnh kỳ tương ứng")
	ErrBountyGone   = errors.New("nhiệm vụ này không còn trên bảng")
	ErrBountyDay    = errors.New("hôm nay đã nhận đủ 50 nhiệm vụ treo thưởng")
	ErrBountyFull   = errors.New("nhiệm vụ nhận đã đạt đến giới hạn")

	bannerItems = [...]int{731, 1330, 1331, 1332, 1333, 1335}
	mixedColors = [...]int{40, 30, 20, 8, 2}
)

type BountyLine struct {
	Quest *models.QuestTemplate
	Color int
}

func (s *Service) SetBountyBoards(boards quest.BountyBoards) {
	s.bountyBoards = boards
}

func (s *Service) Bounties(ctx context.Context, charID int64) ([]*BountyLine, error) {
	defer s.lockBounties(charID)()
	board, err := s.todaysBoard(ctx, charID)
	if err != nil {
		return nil, err
	}
	return s.bountyLines(board), nil
}

func (s *Service) RefreshBounties(ctx context.Context, charID int64, banner int) (*pkgitem.Item, []*BountyLine, error) {
	if banner < 0 || banner >= len(bannerItems) {
		return nil, nil, pkgerrors.ErrInvalidArgs
	}
	if s.bountyBoards == nil || s.dailyCounts == nil || s.itemService == nil {
		return nil, nil, pkgerrors.ErrSystemError
	}
	defer s.lockBounties(charID)()
	board, err := s.todaysBoard(ctx, charID)
	if err != nil {
		return nil, nil, err
	}
	counts, err := s.dailyCounts.List(ctx, charID, time.Now())
	if err != nil {
		return nil, nil, err
	}
	if counts[bountyRefreshKind] >= bountyRefreshes {
		return nil, nil, ErrBountyLimit
	}
	color := func() int { return banner - 1 }
	if banner == mixedBanner {
		color = mixedColor
	}
	offers, err := s.drawBounties(ctx, charID, color)
	if err != nil {
		return nil, nil, err
	}
	if len(offers) == 0 {
		return nil, nil, ErrBountyGone
	}
	used, err := s.itemService.ConsumeItemByTemplateID(ctx, charID, bannerItems[banner])
	if err != nil {
		return nil, nil, err
	}
	if used == nil {
		return nil, nil, ErrBountyBanner
	}
	s.countDaily(ctx, charID, bountyRefreshKind)
	fresh := &quest.BountyBoard{Day: board.Day, Offers: offers, Colors: board.Colors}
	if err := s.bountyBoards.Save(ctx, charID, fresh); err != nil {
		return used, nil, err
	}
	return used, s.bountyLines(fresh), nil
}

func (s *Service) TakeBounty(ctx context.Context, charID int64, place int) (*quest.QuestProgress, error) {
	if s.bountyBoards == nil || s.dailyCounts == nil {
		return nil, pkgerrors.ErrSystemError
	}
	defer s.lockBounties(charID)()
	counts, err := s.dailyCounts.List(ctx, charID, time.Now())
	if err != nil {
		return nil, err
	}
	if counts[takenKind] >= takenPerDay {
		return nil, ErrBountyDay
	}
	board, err := s.todaysBoard(ctx, charID)
	if err != nil {
		return nil, err
	}
	if place < 0 || place >= len(board.Offers) || board.Offers[place].Taken {
		return nil, ErrBountyGone
	}
	active, err := s.questRepo.FindActiveByCharacter(ctx, charID)
	if err != nil {
		return nil, err
	}
	if len(active) >= maxOwnQuests {
		return nil, ErrBountyFull
	}
	offer := board.Offers[place]
	taken := &quest.BountyBoard{Day: board.Day, Offers: slices.Clone(board.Offers), Colors: maps.Clone(board.Colors)}
	taken.Offers[place].Taken = true
	if taken.Colors == nil {
		taken.Colors = make(map[int]int, 1)
	}
	taken.Colors[offer.QuestID] = offer.Color
	if err := s.bountyBoards.Save(ctx, charID, taken); err != nil {
		return nil, err
	}
	s.forgetFinishedBounty(ctx, charID, offer.QuestID)
	qp, err := s.AcceptQuest(ctx, charID, offer.QuestID, s.GetInitialObjectives(offer.QuestID))
	if err != nil {
		if undo := s.bountyBoards.Save(ctx, charID, board); undo != nil {
			s.logger.Error("Failed to hang a bounty up again", zap.Int64("character_id", charID), zap.Int("quest_id", offer.QuestID), zap.Error(undo))
		}
		return nil, err
	}
	s.countDaily(ctx, charID, takenKind)
	return qp, nil
}

func (s *Service) lockBounties(charID int64) func() {
	value, _ := s.bountyLocks.LoadOrStore(charID, make(chan struct{}, 1))
	lock := value.(chan struct{})
	lock <- struct{}{}
	return func() { <-lock }
}

func (s *Service) todaysBoard(ctx context.Context, charID int64) (*quest.BountyBoard, error) {
	if s.bountyBoards == nil {
		return nil, pkgerrors.ErrSystemError
	}
	board, err := s.bountyBoards.Get(ctx, charID)
	if err != nil {
		return nil, err
	}
	today := time.Now()
	if board != nil && board.Day.Format(time.DateOnly) == today.Format(time.DateOnly) {
		return board, nil
	}
	offers, err := s.drawBounties(ctx, charID, func() int { return 0 })
	if err != nil {
		return nil, err
	}
	fresh := &quest.BountyBoard{Day: today, Offers: offers}
	if board != nil {
		fresh.Colors = board.Colors
	}
	if err := s.bountyBoards.Save(ctx, charID, fresh); err != nil {
		return nil, err
	}
	return fresh, nil
}

func (s *Service) drawBounties(ctx context.Context, charID int64, color func() int) ([]quest.Bounty, error) {
	if s.gameDataManager == nil {
		return nil, errors.New("game data manager not set")
	}
	char, err := s.GetCharacter(ctx, charID)
	if err != nil {
		return nil, err
	}
	active, err := s.questRepo.FindActiveByCharacter(ctx, charID)
	if err != nil {
		return nil, err
	}
	activeIDs := make(map[int]bool, len(active))
	for _, qp := range active {
		activeIDs[qp.QuestID] = true
	}
	fitting := make([]int, 0, boardPlaces)
	for _, tpl := range s.gameDataManager.GetAllQuests() {
		if tpl == nil || int(tpl.Type) != predef.QuestTypeCallboard {
			continue
		}
		if fits, _ := s.CanAcceptQuestWithSnapshot(ctx, char, tpl, activeIDs, nil); fits {
			fitting = append(fitting, int(tpl.ID))
		}
	}
	rand.Shuffle(len(fitting), func(i, j int) { fitting[i], fitting[j] = fitting[j], fitting[i] })
	offers := make([]quest.Bounty, 0, boardPlaces)
	for _, id := range fitting[:min(len(fitting), boardPlaces)] {
		offers = append(offers, quest.Bounty{QuestID: id, Color: color()})
	}
	return offers, nil
}

func mixedColor() int {
	total := 0
	for _, share := range mixedColors {
		total += share
	}
	left := rand.Intn(total)
	for color, share := range mixedColors {
		if left < share {
			return color
		}
		left -= share
	}
	return 0
}

func (s *Service) bountyLines(board *quest.BountyBoard) []*BountyLine {
	lines := make([]*BountyLine, len(board.Offers))
	for place, offer := range board.Offers {
		if offer.Taken {
			continue
		}
		if tpl := s.gameDataManager.GetQuest(offer.QuestID); tpl != nil {
			lines[place] = &BountyLine{Quest: tpl, Color: offer.Color}
		}
	}
	return lines
}

func (s *Service) questColor(ctx context.Context, charID int64, tpl *models.QuestTemplate) int {
	if int(tpl.Type) != predef.QuestTypeCallboard || s.bountyBoards == nil {
		return int(tpl.Color)
	}
	board, err := s.bountyBoards.Get(ctx, charID)
	if err != nil {
		s.logger.Error("Failed to read the color of a bounty", zap.Int64("character_id", charID), zap.Int("quest_id", int(tpl.ID)), zap.Error(err))
		return int(tpl.Color)
	}
	if board == nil {
		return int(tpl.Color)
	}
	return board.Colors[int(tpl.ID)]
}

func (s *Service) forgetFinishedBounty(ctx context.Context, charID int64, questID int) {
	old, err := s.questRepo.FindByCharacterAndQuest(ctx, charID, questID)
	if err != nil || old == nil || old.Status != quest.QuestStatusCompleted {
		return
	}
	if err := s.questRepo.Delete(ctx, old.ID); err != nil {
		s.logger.Warn("Failed to clear a finished bounty", zap.Int64("character_id", charID), zap.Int("quest_id", questID), zap.Error(err))
	}
}

func tokenOf(tpl *models.QuestTemplate) []*models.QuestAwardTemplate {
	if tpl == nil || int(tpl.Type) != predef.QuestTypeCallboard || tpl.AScriptText == "" {
		return nil
	}
	return []*models.QuestAwardTemplate{{ItemID: bountyToken, Type: itemTable, Kind: 1, Num: 1, B: 1, Qid: float64(tpl.ID)}}
}
