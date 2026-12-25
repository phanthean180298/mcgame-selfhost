// Open-sourced by BaoLT

// The rewards the original names in the text of an achievement ("Phần thưởng Ấn Chương Trí Tuệ"). The data has no
// column for them, so the texts are written out here. The reward columns of data_tbl_achievement, when filled in, go first.
package achievement

type Reward struct {
	Item  int
	Medal int
	Title int
	Count int
}

const (
	starSpirit   = 3984
	guildMedal   = 4134
	meritMedal   = 4155
	crystalKey   = 3724
	spiritFruit  = 4029
	petElixir    = 408
	punkBag      = 4846
	bearBag      = 6787
	orangeBanner = 1335
	purpleBanner = 1333
	blueBanner   = 1332
)

func items(id, count int) []Reward { return []Reward{{Item: id, Count: count}} }
func medal(id int) []Reward        { return []Reward{{Medal: id, Count: 1}} }
func title(id int) []Reward        { return []Reward{{Title: id, Count: 1}} }

var rewards = map[int][]Reward{
	1008: items(starSpirit, 2), 4004: items(starSpirit, 2), 6103: items(starSpirit, 2), 6170: items(starSpirit, 3), 6172: items(starSpirit, 2),
	6187: items(starSpirit, 1), 6190: items(starSpirit, 1), 6191: items(starSpirit, 3), 6192: items(spiritFruit, 5),
	1015: medal(449), 1032: medal(328), 1035: medal(361), 2012: medal(111), 2015: medal(23), 2019: medal(1), 2032: medal(155),
	6026: medal(394), 6096: medal(383), 6102: medal(416), 6150: medal(317), 6153: medal(133),
	1021: title(277), 2013: title(257), 2017: title(256), 2044: title(514), 4013: title(275), 5050: title(279), 6030: title(276),
	6078: title(278), 6092: title(273), 6203: title(336), 6204: title(337), 6205: title(338), 6206: title(339), 6207: title(340), 6226: title(344),
	6208: items(guildMedal, 1), 6209: items(meritMedal, 3), 6210: append(items(guildMedal, 1), items(crystalKey, 1)...),
	6211: items(meritMedal, 1), 6212: append(items(guildMedal, 2), items(crystalKey, 1)...),
	6245: items(punkBag, 1), 6428: items(bearBag, 1),
	6432: items(orangeBanner, 1), 6433: items(purpleBanner, 1), 6434: items(blueBanner, 1),
	6435: items(petElixir, 1), 6436: items(petElixir, 1), 6437: items(petElixir, 1),
}

func RewardsOf(achievementID int) []Reward {
	return rewards[achievementID]
}
