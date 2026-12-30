// The bounty board: places that never shift, one draw a day, colors kept for the reward.
package quest

import (
	"context"
	"errors"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/gamedata/predef"
	pkgerrors "mcgame-server/pkg/errors"
)

type fakeBoards struct{ board *quest.BountyBoard }

func (f *fakeBoards) Get(context.Context, int64) (*quest.BountyBoard, error) { return f.board, nil }
func (f *fakeBoards) Save(_ context.Context, _ int64, board *quest.BountyBoard) error {
	f.board = board
	return nil
}

func newBountyService(t *testing.T) (*Service, *fakeBoards) {
	t.Helper()
	templates := []models.QuestTemplate{{ID: 1, Type: predef.QuestTypeLoop, SubType: "7-4"}, {ID: 99, Type: predef.QuestTypeCallboard, MinLevel: 90}}
	for id := int64(10); id < 25; id++ {
		templates = append(templates, models.QuestTemplate{ID: id, Type: predef.QuestTypeCallboard, AwardExpRe: 50, MinLevel: 10, MaxLevel: 69, Gender: 2})
	}
	svc := NewService(newQuestTestQuestRepo(), zap.NewNop())
	svc.SetGameDataManager(newLoopTestManager(t, []models.QuestLoopTemplate{{ID: 4, Num: 10}}, templates))
	svc.SetCharacterRepository(&questTestCharacterRepo{char: &domainchar.Character{ID: 1, Level: 60}})
	svc.SetDailyCounts(&fakeDailyCounts{done: map[string]int{}})
	boards := &fakeBoards{}
	svc.SetBountyBoards(boards)
	return svc, boards
}

func TestBounties_ATakenOneLeavesItsPlaceEmpty(t *testing.T) {
	svc, _ := newBountyService(t)
	ctx := context.Background()
	before, err := svc.Bounties(ctx, 1)
	if err != nil || len(before) != boardPlaces {
		t.Fatalf("board = %d places, %v", len(before), err)
	}
	qp, err := svc.TakeBounty(ctx, 1, 3)
	if err != nil || int64(qp.QuestID) != before[3].Quest.ID {
		t.Fatalf("took %+v, %v, want quest %d", qp, err, before[3].Quest.ID)
	}
	after, err := svc.Bounties(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	for place := range before {
		if place == 3 {
			if after[place] != nil {
				t.Fatal("the taken bounty still hangs there")
			}
		} else if after[place].Quest.ID != before[place].Quest.ID {
			t.Fatalf("place %d changed", place)
		}
	}
	if _, err := svc.TakeBounty(ctx, 1, 3); !errors.Is(err, ErrBountyGone) {
		t.Fatalf("second take = %v", err)
	}
	if _, err := svc.TakeBounty(ctx, 1, boardPlaces); !errors.Is(err, ErrBountyGone) {
		t.Fatalf("take beyond the board = %v", err)
	}
}

func TestBounties_ColorStaysWithTheTakenQuest(t *testing.T) {
	svc, boards := newBountyService(t)
	ctx := context.Background()
	if _, err := svc.Bounties(ctx, 1); err != nil {
		t.Fatal(err)
	}
	boards.board.Offers[0].Color = 4
	qp, err := svc.TakeBounty(ctx, 1, 0)
	if err != nil {
		t.Fatal(err)
	}
	boards.board.Day = boards.board.Day.AddDate(0, 0, -1)
	if _, err := svc.Bounties(ctx, 1); err != nil {
		t.Fatal(err)
	}
	if got := svc.EnrichQuestDTO(ctx, qp)["c"]; got != 4 {
		t.Fatalf("color = %v, want 4", got)
	}
}

func TestRefreshBounties_StopsAfterFourADay(t *testing.T) {
	svc, _ := newBountyService(t)
	svc.SetItemService(&item.Service{})
	svc.SetDailyCounts(&fakeDailyCounts{done: map[string]int{bountyRefreshKind: bountyRefreshes}})
	if _, _, err := svc.RefreshBounties(context.Background(), 1, 2); !errors.Is(err, ErrBountyLimit) {
		t.Fatalf("fifth refresh = %v", err)
	}
	if _, _, err := svc.RefreshBounties(context.Background(), 1, len(bannerItems)); !errors.Is(err, pkgerrors.ErrInvalidArgs) {
		t.Fatalf("unknown banner = %v", err)
	}
}

func TestTakeBounty_StopsAfterFiftyADay(t *testing.T) {
	svc, boards := newBountyService(t)
	counts := &fakeDailyCounts{done: map[string]int{takenKind: takenPerDay - 1}}
	svc.SetDailyCounts(counts)
	ctx := context.Background()
	if _, err := svc.TakeBounty(ctx, 1, 0); err != nil {
		t.Fatalf("the fiftieth: %v", err)
	}
	if _, err := svc.TakeBounty(ctx, 1, 1); !errors.Is(err, ErrBountyDay) || boards.board.Offers[1].Taken {
		t.Fatalf("the next = %v", err)
	}
	if boardPlaces*(1+bountyRefreshes) != takenPerDay {
		t.Fatal("the banners of a day no longer reach the limit")
	}
}

func TestMixedColor_StaysInRange(t *testing.T) {
	for range 500 {
		if color := mixedColor(); color < 0 || color >= len(predef.CallboardAwardNum) {
			t.Fatalf("color %d", color)
		}
	}
}

func TestTokenOf_OnlyForBountiesThatPromiseOne(t *testing.T) {
	with := &models.QuestTemplate{ID: 5, Type: predef.QuestTypeCallboard, AScriptText: "2 materials and a token"}
	if awards := tokenOf(with); len(awards) != 1 || int(awards[0].ItemID) != bountyToken || int(awards[0].Num) != 1 {
		t.Fatalf("awards = %+v", awards)
	}
	if tokenOf(&models.QuestTemplate{ID: 6, Type: predef.QuestTypeCallboard}) != nil || tokenOf(&models.QuestTemplate{ID: 7, Type: predef.QuestTypeLoop, AScriptText: "x"}) != nil {
		t.Fatal("a token without a promise")
	}
}
