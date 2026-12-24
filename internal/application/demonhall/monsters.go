// The monsters of "Chu Ma Điện". The teams of creatures come from the names in the creature table ("Quái Chính 1
// Chu Ma Điện", "Tiểu Quái 1 Chu Ma Điện"), what a win pays from the scripts of the five monsters (npc 1771-1775).
// The scripts also hand out packages 883 and 884 and leave chests behind; what is in them is not in the game data,
// so they are left out. How many monsters stand in the hall and how many followers one brings is set here.
package demonhall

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
	badgeBelow int
}

var rewards = map[int]Reward{
	Elite:     {Exp: 1.2, Money: 0.4},
	Guard:     {Exp: 1.2, Money: 0.4},
	Warrior:   {Exp: 1.2, Money: 0.4},
	Commander: {Exp: 4, Money: 1.5, badgeBelow: 35},
	King:      {Exp: 12, Money: 4, badgeBelow: 100},
}

func RewardOf(npc int) Reward { return rewards[npc] }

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
	if level < badgeLevel || random(badgeRollSize)+1 >= r.badgeBelow {
		return 0
	}
	return badge
}
