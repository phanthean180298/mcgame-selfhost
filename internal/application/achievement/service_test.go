// Open-sourced by BaoLT

package achievement

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"testing"
	"time"

	domainachievement "mcgame-server/internal/domain/achievement"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type fakeRepo struct {
	rows   map[int64]*domainachievement.Progress
	facts  map[string]int64
	counts map[tallyKey]int64
	broken error
}

func (r *fakeRepo) GetProgressByCharacter(context.Context, int64) ([]*domainachievement.Progress, error) {
	rows := make([]*domainachievement.Progress, 0, len(r.rows))
	for _, row := range r.rows {
		rows = append(rows, row)
	}
	return rows, nil
}

func (r *fakeRepo) Facts(context.Context, int64) (map[string]int64, error) { return r.facts, nil }

func (r *fakeRepo) Counts(context.Context, int64) ([]domainachievement.Count, error) {
	counts := make([]domainachievement.Count, 0, len(r.counts))
	for key, n := range r.counts {
		counts = append(counts, domainachievement.Count{Kind: key.kind, Subject: key.subject, N: n})
	}
	return counts, nil
}

func (r *fakeRepo) AddCounts(_ context.Context, _ int64, counts []domainachievement.Count, _ int64) error {
	if r.broken != nil {
		return r.broken
	}
	for _, count := range counts {
		r.counts[tallyKey{count.Kind, count.Subject}] += count.N
	}
	return nil
}

func (r *fakeRepo) Finish(_ context.Context, charID int64, ids []int, at time.Time) ([]int, error) {
	for _, id := range ids {
		r.rows[int64(id)] = &domainachievement.Progress{CharacterID: charID, AchievementID: int64(id), IsCompleted: true, CompletedAt: &at}
	}
	return ids, nil
}

func (r *fakeRepo) SetClaimed(_ context.Context, _, id int64, claimed bool) (bool, error) {
	row := r.rows[id]
	if row == nil || !row.IsCompleted || row.IsClaimed == claimed {
		return false, nil
	}
	row.IsClaimed = claimed
	return true, nil
}

func testService(t *testing.T, achievements []models.AchievementTemplate, requirements []models.AchievementRequireTemplate) (*Service, *fakeRepo) {
	t.Helper()
	manager := gamedata.NewManager(nil, zap.NewNop())
	if err := manager.GetCache().LoadTable(models.TableAchievement, encode(t, achievements)); err != nil {
		t.Fatal(err)
	}
	if err := manager.GetCache().LoadTable(models.TableAchievementRequire, encode(t, requirements)); err != nil {
		t.Fatal(err)
	}
	repo := &fakeRepo{rows: map[int64]*domainachievement.Progress{}, facts: map[string]int64{}, counts: map[tallyKey]int64{}}
	service := NewService(repo, zap.NewNop())
	service.SetGameDataManager(manager)
	return service, repo
}

func encode[T any](t *testing.T, rows []T) []json.RawMessage {
	t.Helper()
	encoded := make([]json.RawMessage, len(rows))
	for i, row := range rows {
		data, err := json.Marshal(row)
		if err != nil {
			t.Fatal(err)
		}
		encoded[i] = data
	}
	return encoded
}

func TestSnapshotShowsProgressByRequirement(t *testing.T) {
	service, repo := testService(t,
		[]models.AchievementTemplate{{ID: 1001, Award: 5, Enable: 1}, {ID: 1048, Award: 7, Enable: 1}, {ID: 1002, Award: 9, Enable: 1}},
		[]models.AchievementRequireTemplate{{ID: 1, Aid: 1001}, {ID: 50, Aid: 1048, Num: 5}, {ID: 2, Aid: 1002}})
	repo.facts = map[string]int64{"level": 12, "titles": 3}

	snapshot, err := service.LoadSnapshot(context.Background(), 99)
	if err != nil {
		t.Fatal(err)
	}
	if snapshot.AchievementPoints != 5 || len(snapshot.AchieveLog) != 1 || snapshot.AchieveLog["1001"].(int64) <= leastClientTime {
		t.Fatalf("points %d, finished %v", snapshot.AchievementPoints, snapshot.AchieveLog)
	}
	titles := snapshot.AchieveReqLog["50"].(map[string]interface{})
	if titles["done"] != int64(0) || titles["progress"] != int64(3) {
		t.Fatalf("requirement with a number: %v", titles)
	}
	if _, shown := snapshot.AchieveReqLog["2"]; shown {
		t.Fatal("the client draws any entry of a requirement without a number as fulfilled")
	}
}

func TestMetRequirementStaysMet(t *testing.T) {
	service, repo := testService(t, []models.AchievementTemplate{{ID: 1036, Enable: 1}},
		[]models.AchievementRequireTemplate{{ID: 36, Aid: 1036}, {ID: 37, Aid: 1036}})
	repo.facts = map[string]int64{"worn:1975": 1}
	if first, err := service.Check(context.Background(), 1); err != nil || len(first.Finished) != 0 || !slices.Equal(first.Met, []int{36}) {
		t.Fatalf("%+v, %v", first, err)
	}
	repo.facts = map[string]int64{"worn:1974": 1}
	second, err := service.Check(context.Background(), 1)
	if err != nil || !slices.Equal(second.Finished, []int{1036}) || !slices.Equal(second.Changed, []int{37}) {
		t.Fatalf("%+v, %v", second, err)
	}
	if third, _ := service.Check(context.Background(), 1); len(third.Finished)+len(third.Changed)+len(third.Met) != 0 {
		t.Fatalf("nothing new, got %+v", third)
	}
}

func TestPointsOpenTheNextAchievement(t *testing.T) {
	service, repo := testService(t, []models.AchievementTemplate{{ID: 6188, Award: 1, Enable: 1}, {ID: 1001, Award: 1000, Enable: 1}},
		[]models.AchievementRequireTemplate{{ID: 555, Aid: 6188}, {ID: 1, Aid: 1001}})
	repo.facts = map[string]int64{"level": 10}
	checked, err := service.Check(context.Background(), 1)
	if err != nil || len(checked.Finished) != 2 || checked.Points != 1001 {
		t.Fatalf("%+v, %v", checked, err)
	}
}

func TestUnknownRequirementNeverFinishes(t *testing.T) {
	service, _ := testService(t, []models.AchievementTemplate{{ID: 1, Enable: 1}, {ID: 2, Enable: 1}}, []models.AchievementRequireTemplate{{ID: 99999, Aid: 1}})
	if checked, err := service.Check(context.Background(), 1); err != nil || len(checked.Finished) != 0 {
		t.Fatalf("%+v, %v", checked, err)
	}
}

func TestCountsSurviveAFailedSave(t *testing.T) {
	service, repo := testService(t, nil, nil)
	service.Count(1, "kill", 144, 1)
	service.Count(1, "kill", 5, 1)
	service.Count(1, "best.spent", 0, 30)
	service.Count(1, "best.spent", 0, 20)
	repo.broken = errors.New("down")
	if _, err := service.Check(context.Background(), 1); err == nil {
		t.Fatal("a failed save must be reported")
	}
	repo.broken = nil
	service.Count(1, "kill", 144, 1)
	if err := service.FlushAll(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(repo.counts) != 2 || repo.counts[tallyKey{"kill", 144}] != 2 || repo.counts[tallyKey{"best.spent", 0}] != 30 {
		t.Fatalf("counts %v", repo.counts)
	}
}

func TestRewardIsTakenOnce(t *testing.T) {
	service, repo := testService(t, nil, nil)
	ctx := context.Background()
	if err := service.Claim(ctx, 1, 1008); !errors.Is(err, ErrNotFinished) {
		t.Fatalf("not finished yet: %v", err)
	}
	repo.rows[1008] = &domainachievement.Progress{AchievementID: 1008, IsCompleted: true}
	if err := service.Claim(ctx, 1, 1008); err != nil {
		t.Fatal(err)
	}
	if err := service.Claim(ctx, 1, 1008); !errors.Is(err, ErrNotFinished) {
		t.Fatalf("second claim: %v", err)
	}
	if err := service.GiveBack(ctx, 1, 1008); err != nil || repo.rows[1008].IsClaimed {
		t.Fatalf("given back: %v", err)
	}
}
