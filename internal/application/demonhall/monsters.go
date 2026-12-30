// The monsters of "Chu Ma Điện". The teams of creatures come from the names in the creature table ("Quái Chính 1
// Chu Ma Điện", "Tiểu Quái 1 Chu Ma Điện"), what a win pays from the scripts of the five monsters (npc 1771-1775).
// The scripts also hand out packages 883 and 884 and leave chests behind; what is in them is not in the game data,
// so they are left out. How many monsters stand in the hall and how many followers one brings is set here.
package demonhall

import (
	"slices"

	"mcgame-server/internal/domain/rewardbook"
)

const (
	Elite     = 1771
	Guard     = 1772
	Warrior   = 1773
	Commander = 1774
	King      = 1775

	badge         = 56
	badgeLevel    = 145
	firstMonster  = 840000
	followers     = 4
	badgeRollSize = 100
)

var hallPlan = []int{Elite, Elite, Elite, Elite, Guard, Guard, Guard, Guard, Warrior, Warrior, Warrior, Warrior, Commander, Commander, King}

type Squad struct {
	Lead, Followers []int
}

var squads = map[int]Squad{
	Elite:     {Lead: []int{1240}, Followers: []int{1241}},
	Guard:     {Lead: []int{1242}, Followers: []int{1250}},
	Warrior:   {Lead: []int{1243}, Followers: []int{1251}},
	Commander: {Lead: []int{1244}},
	King:      {Lead: []int{1245}, Followers: []int{1246, 1247, 1248, 1249}},
}

type Reward struct {
	Exp, Money float64
	badgeRate  int
}

var (
	rewardKinds  = []int{Elite, Guard, Warrior, Commander, King}
	rewardFields = []rewardbook.Field{
		rewardbook.Decimal("exp", "Kinh nghiệm (lần kinh nghiệm cấp)", 0, 100), rewardbook.Decimal("money", "Tiền (lần kinh nghiệm cấp)", 0, 100),
		rewardbook.Number("badge", "Khả năng ra ấn chương (%), từ cấp 145", 0, 100),
	}
	rewards = rewardbook.New(rewardbook.Table{
		Key: "demon_hall", Group: rewardbook.GroupEvent, Title: "Chu Ma Điện: thắng quái",
		Labels: []string{"Tinh Anh Ma Điện", "Vệ Sĩ Ma Điện", "Dũng Sĩ Ma Điện", "Thống Lĩnh Ma Điện", "Chu Ma Vương"}, Fields: rewardFields,
		Rows: rewardbook.Rows(rewardFields, []float64{1.2, 0.4, 0}, []float64{1.2, 0.4, 0}, []float64{1.2, 0.4, 0}, []float64{4, 1.5, 34}, []float64{12, 4, 99}),
	})
)

func RewardOf(npc int) Reward {
	at := slices.Index(rewardKinds, npc)
	if at < 0 {
		return Reward{}
	}
	row := rewards.Row(at)
	return Reward{Exp: row["exp"], Money: row["money"], badgeRate: row.Int("badge")}
}

func SquadOf(npc int) (lead, others []int) {
	squad := squads[npc]
	if len(squad.Followers) == 0 {
		return squad.Lead, nil
	}
	for i := range followers {
		others = append(others, squad.Followers[i%len(squad.Followers)])
	}
	return squad.Lead, others
}

func (r Reward) Badge(level int, random func(int) int) int {
	if level < badgeLevel || random(badgeRollSize) >= r.badgeRate {
		return 0
	}
	return badge
}
