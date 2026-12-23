// "Phần thưởng Hồi phục": the experience of the daily quests a character missed yesterday, bought
// back for silver (70%) or gold (100%). Costs and limits are the ones the client shows.
// A claim first moves yesterday's count, which succeeds once, and only then charges and pays.
package quest

import (
	"context"
	"errors"
	"time"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/gamedata/predef"

	"go.uber.org/zap"
)

const (
	FindBackPracticeKind = "xiuxing"
	FindBackClassKind    = "xueyuan"
	FindBackPetKind      = "chongwu"
	FindBackOrderKind    = "panjun"
	FindBackDemonKind    = "feimo"
	FindBackBountyKind   = "xuanshang"

	bountyRefreshKind   = "xuanshang_refresh"
	findBackMinLevel    = 50
	findBackPaySilver   = 1
	findBackPayGold     = 2
	findBackSilverShare = 0.7
	classQuestsPerRound = 10
	bountiesPerDay      = 10
	bountyRefreshes     = 4
	bannerSilver        = 100000
	bannerGold          = 5
	bountyGold          = 5
	petLevelLead        = 5
	randomBanner        = 5
)

var (
	ErrFindBackNothing = errors.New("không có nhiệm vụ cần hồi phục")
	ErrFindBackLevel   = errors.New("cấp độ chưa đủ để hồi phục")
	ErrFindBackMoney   = errors.New("không đủ bạc hoặc vàng")
	ErrFindBackPet     = errors.New("pet tham chiến chưa phù hợp để hồi phục")
	ErrFindBackBanner  = errors.New("hiện chưa có lệnh kỳ")
)

type findBackRule struct {
	clientType int
	loopID     int
	rounds     int
	perRound   int
	silver     int64
	gold       int64
	minLevel   int
	forPlayer  bool
	forPet     bool
}

var findBackRules = map[string]findBackRule{
	FindBackPracticeKind: {clientType: 1, loopID: 6, rounds: 1, perRound: 1, silver: 200000, gold: 10, minLevel: 70, forPlayer: true},
	FindBackClassKind:    {clientType: 2, rounds: 2, perRound: classQuestsPerRound, silver: 100000, gold: 5, forPlayer: true, forPet: true},
	FindBackPetKind:      {clientType: 3, loopID: 5, rounds: 1, perRound: 1, silver: 400000, gold: 10, forPet: true},
	FindBackOrderKind:    {clientType: 4, loopID: 4, rounds: 1, perRound: 1, silver: 300000, gold: 30, forPlayer: true},
	FindBackDemonKind:    {clientType: 5, loopID: 16, rounds: 1, perRound: 1, silver: 300000, gold: 30, forPlayer: true},
}

var bannerColors = []int{1330, 1331, 1332, 1333, 1335, 731}

type FindBackResult struct {
	ClientType int
	Num        int
	Refresh    int
	Color      int
	Exp        int64
	PlayerExp  int64
	Char       *character.Character
	OldLevel   int
	LevelUp    bool
	PetChanged bool
	PetLevelUp bool
	Banner     *item.Item
}

func (s *Service) SetDailyCounts(counts quest.DailyCounts) {
	s.dailyCounts = counts
}

func (s *Service) countDaily(ctx context.Context, charID int64, kind string) {
	if s.dailyCounts == nil || kind == "" {
		return
	}
	if _, err := s.dailyCounts.Add(ctx, charID, time.Now(), kind, 1); err != nil {
		s.logger.Warn("Failed to count a daily quest", zap.Int64("character_id", charID), zap.String("kind", kind), zap.Error(err))
	}
}

func loopDailyKind(loopID int) string {
	for kind, rule := range findBackRules {
		if rule.loopID == loopID && loopID > 0 {
			return kind
		}
	}
	return ""
}

func (s *Service) questDailyKind(questID int) string {
	if s.gameDataManager == nil {
		return ""
	}
	tpl := s.gameDataManager.GetQuest(questID)
	switch {
	case tpl == nil:
		return ""
	case int(tpl.Type) == predef.QuestTypeClass:
		return FindBackClassKind
	case int(tpl.Type) == predef.QuestTypeCallboard:
		return FindBackBountyKind
	}
	return ""
}

func (r findBackRule) missing(done int) int {
	return max(0, r.rounds-done/r.perRound)
}

func (s *Service) findBackState(ctx context.Context, charID int64) (*character.Character, map[string]int, time.Time, error) {
	day := time.Now().AddDate(0, 0, -1)
	if s.dailyCounts == nil || s.charRepo == nil || s.gameDataManager == nil {
		return nil, nil, day, errors.New("find back is not configured")
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, nil, day, err
	}
	if char.Level < findBackMinLevel {
		return nil, nil, day, ErrFindBackLevel
	}
	now := time.Now()
	midnight := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	if !char.CreatedAt.Before(midnight) {
		return char, nil, day, nil
	}
	counts, err := s.dailyCounts.List(ctx, charID, day)
	if err != nil {
		return nil, nil, day, err
	}
	return char, counts, day, nil
}

func (s *Service) FindBackData(ctx context.Context, charID int64) (map[string]interface{}, error) {
	char, counts, _, err := s.findBackState(ctx, charID)
	if err != nil {
		return nil, err
	}
	num := map[string]interface{}{"xuanshang_color": 0}
	exp := map[string]interface{}{}
	for kind, rule := range findBackRules {
		missing := rule.missing(counts[kind])
		if counts == nil || char.Level < rule.minLevel || s.roundExp(char, rule) <= 0 {
			missing = 0
		}
		num[kind] = rule.rounds - missing
		exp[kind] = s.roundExp(char, rule) * int64(missing)
	}
	done, refreshed := min(counts[FindBackBountyKind], bountiesPerDay), min(counts[bountyRefreshKind], bountyRefreshes)
	if counts == nil {
		done, refreshed = bountiesPerDay, bountyRefreshes
	}
	num["xuanshang_num"], num["xuanshang_refresh"] = done, refreshed
	exp[FindBackBountyKind] = s.bountyExp(char) * int64(bountiesLeft(done))
	return map[string]interface{}{"num": num, "exp": exp}, nil
}

func bountiesLeft(done int) int {
	if done >= bountiesPerDay {
		return bountiesPerDay
	}
	return bountiesPerDay - done
}

func (s *Service) FindBack(ctx context.Context, charID int64, kind string, pay int) (*FindBackResult, error) {
	rule, ok := findBackRules[kind]
	if !ok {
		return nil, ErrFindBackNothing
	}
	char, counts, day, err := s.findBackState(ctx, charID)
	if err != nil {
		return nil, err
	}
	if char.Level < rule.minLevel {
		return nil, ErrFindBackLevel
	}
	missing := rule.missing(counts[kind])
	if counts == nil || missing == 0 || s.roundExp(char, rule) <= 0 {
		return nil, ErrFindBackNothing
	}
	if kind == FindBackPetKind && !s.petMayFindBack(ctx, char) {
		return nil, ErrFindBackPet
	}
	claim := findBackClaim{
		day: day, kind: kind, from: counts[kind], to: rule.rounds * rule.perRound, pay: pay,
		silver: rule.silver * int64(missing), gold: rule.gold * int64(missing),
		exp: s.roundExp(char, rule) * int64(missing), forPlayer: rule.forPlayer, forPet: rule.forPet,
	}
	result, err := s.payFindBack(ctx, char, claim)
	if err != nil {
		return nil, err
	}
	result.ClientType, result.Num = rule.clientType, missing
	return result, nil
}

func (s *Service) FindBackBounties(ctx context.Context, charID int64, pay int) (*FindBackResult, error) {
	char, counts, day, err := s.findBackState(ctx, charID)
	if err != nil {
		return nil, err
	}
	done := counts[FindBackBountyKind]
	if counts == nil || done >= bountiesPerDay {
		return nil, ErrFindBackNothing
	}
	result, err := s.payFindBack(ctx, char, findBackClaim{
		day: day, kind: FindBackBountyKind, from: done, to: bountiesPerDay, pay: pay, gold: bountyGold,
		exp: s.bountyExp(char) * int64(bountiesPerDay-done), forPlayer: true,
	})
	if err != nil {
		return nil, err
	}
	return s.bountyResult(char, result, min(counts[bountyRefreshKind], bountyRefreshes), 0), nil
}

func (s *Service) FindBackBountiesByBanner(ctx context.Context, charID int64, pay int, banner int) (*FindBackResult, error) {
	char, counts, day, err := s.findBackState(ctx, charID)
	if err != nil {
		return nil, err
	}
	refreshed := counts[bountyRefreshKind]
	if counts == nil || counts[FindBackBountyKind] < bountiesPerDay || refreshed >= bountyRefreshes {
		return nil, ErrFindBackNothing
	}
	if banner < 0 || banner >= len(bannerColors) || s.itemService == nil {
		return nil, ErrFindBackBanner
	}
	color := banner
	if banner == randomBanner {
		color = 1
	}
	result, err := s.payFindBack(ctx, char, findBackClaim{
		day: day, kind: bountyRefreshKind, from: refreshed, to: refreshed + 1, pay: pay,
		silver: bannerSilver, gold: bannerGold, forPlayer: true, bannerTemplate: bannerColors[banner],
		exp: int64(float64(s.bountyExp(char)*bountiesPerDay) * predef.CallboardMultiplier(color)),
	})
	if err != nil {
		return nil, err
	}
	return s.bountyResult(char, result, refreshed+1, banner), nil
}

func (s *Service) bountyResult(char *character.Character, result *FindBackResult, refreshed, color int) *FindBackResult {
	result.ClientType, result.Num, result.Refresh, result.Color = 6, bountiesPerDay, refreshed, color
	result.Exp = s.bountyExp(char) * bountiesPerDay
	return result
}

func (s *Service) roundExp(char *character.Character, rule findBackRule) int64 {
	if rule.loopID == 0 {
		total := int64(0)
		for n := 0; n < classQuestsPerRound; n++ {
			total += predef.CalcClassQuestExp(char.Level, n)
		}
		return total
	}
	loop := s.gameDataManager.GetQuestLoop(rule.loopID)
	if loop == nil {
		return 0
	}
	return averageExp(s.gameDataManager.GetLoopChildren(loopChildPool(rule.loopID)), char)*int64(loop.Num) + loopTotalExp(rule.loopID, int(loop.Num), char.Level)
}

func (s *Service) bountyExp(char *character.Character) int64 {
	bounties := make([]*models.QuestTemplate, 0, 64)
	for _, tpl := range s.gameDataManager.GetAllQuests() {
		if tpl != nil && int(tpl.Type) == predef.QuestTypeCallboard && int(tpl.Color) == 0 {
			bounties = append(bounties, tpl)
		}
	}
	return averageExp(bounties, char)
}

func averageExp(quests []*models.QuestTemplate, char *character.Character) int64 {
	total, found := int64(0), int64(0)
	for _, tpl := range quests {
		if tpl == nil {
			continue
		}
		level := char.Level
		if int(tpl.IsRebirth) > 0 {
			level = char.RebirthLvl
		}
		if level < int(tpl.MinLevel) || (int(tpl.MaxLevel) > 0 && level > int(tpl.MaxLevel)) {
			continue
		}
		total += int64(tpl.AwardExpRe)
		found++
	}
	if found == 0 {
		return 0
	}
	return total / found
}
