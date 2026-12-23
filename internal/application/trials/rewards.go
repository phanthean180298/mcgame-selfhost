// Open-sourced by BaoLT

// Trial floors ("Vùng Đất Rèn Luyện"). Rewards are the tables of the client's TrialsPassMainPanel and
// TrialsPassAwardPanel. Monsters are the creatures named for each floor in the game data; the data has
// neither their formation nor their level, so both are set here.
package trials

const FloorCount = 5

type Reward struct {
	ItemID int
	Count  int
}

type Floor struct {
	Level     int
	Boss      []int
	Creatures []int
	First     []Reward
	Weekly    []Reward
}

var floors = [FloorCount]Floor{
	{130, []int{1814}, []int{1794, 1795, 1796, 1797},
		[]Reward{{4725, 1}, {4591, 1}, {4674, 4}, {4735, 1}},
		[]Reward{{4730, 1}, {4724, 3}, {4674, 1}, {4673, 1}, {4740, 1}}},
	{140, []int{1846}, []int{1837, 1843, 1847, 1840},
		[]Reward{{4726, 1}, {4591, 2}, {4674, 5}, {4736, 1}},
		[]Reward{{4731, 1}, {4591, 1}, {4674, 2}, {4741, 1}}},
	{150, []int{1803, 1802}, []int{1829, 1829},
		[]Reward{{4727, 1}, {4592, 1}, {4674, 8}, {4737, 1}},
		[]Reward{{4732, 1}, {4591, 1}, {4724, 2}, {4674, 4}, {4742, 1}}},
	{160, []int{1821, 1822}, []int{1830, 1830},
		[]Reward{{4728, 1}, {4592, 1}, {4674, 9}, {4738, 1}},
		[]Reward{{4733, 1}, {4591, 1}, {4724, 4}, {4674, 5}, {4743, 1}}},
	{170, []int{1833}, []int{1834, 1835, 1831, 1831},
		[]Reward{{4729, 1}, {4592, 2}, {4674, 10}, {4739, 1}},
		[]Reward{{4734, 1}, {4591, 2}, {4724, 2}, {4674, 6}, {4744, 1}}},
}

func FloorAt(number int) (Floor, bool) {
	if number < 1 || number > FloorCount {
		return Floor{}, false
	}
	return floors[number-1], true
}
