// Strength of the bosses of the handbook (Sổ Tay Ma Thú), by the NPC of the handbook. Bosses that stand on the maps have other
// NPC numbers and are not touched.
// Source: health and hits of all 79 bosses measured by Phan on a server of reference with lowered difficulty, 29 December
// 2026. boss is the row with flag 1, helper those with flag 2. Health is the number of the table.
// A hit is not an attack, so attack and magic are solved backwards: the attack that gives the measured hit in our formula against
// the measured defence (character 1436 and 1551, pet 2077 and 3601), a critical hit counted twice. Where the creature of our
// data gives hits in a fixed ratio to the table, both of its numbers are taken x 0.71, the mean of 45 rows. The others have
// one number for attack and magic. An attack of 0 leaves the attack of the data: no hits were measured up to level 90.
// The attacks were solved with the damage of that day, which grew by 2% for each level of the attacker. Phan had that growth
// removed on 30 December 2026, so AttackScale gives it back to these rows alone and their hits stay the measured ones.
// On 31 December 2026 the defence formula became attack x 4 attack / (4 attack + defence), see damage.go. Every attack was solved
// again so that it gives the same hit as before against the measured character: attack against a defence of 1436, magic against
// 1551, one number where a row has one number for both. The 0.71 above speaks of the numbers before that.
// Not measured and taken from the nearest row: the bosses 2264 and 2275 and 2568 as their helpers, the helpers of 2274 and
// 2567 as their bosses, the bosses 2266 to 2268 as 2265, the boss 2271 in the ratio of 2263, the helpers of 2468 (the table has
// none) as those of 2458, the bosses 2246, 2253, 2254, 2257 and 2259 x 0.71.
// highBossScale is the wish of Phan: the high bosses (STCC) from Ma Chiến up deal 1.5 times the damage of the table, helpers too.
// Change that one number to make them easier or harder. It multiplies the damage and not the attack, because more attack also
// gets through more defence. The health is raised with it only for the four gods (2265 to 2268). The other high bosses have a
// health of 0 here: theirs, and who stands beside them, is in handbook_lineup.go.
package combat

const (
	highBossScale     = 1.5
	handbookHelperRow = 2
	solvedPerLevel    = 0.02
)

type handbookStrength struct {
	life, attack, magic int
}

type handbookTroop struct {
	boss, helper handbookStrength
}

var scaledHighBosses = map[int]bool{
	2264: true, 2265: true, 2266: true, 2267: true, 2268: true, 2269: true, 2270: true, 2272: true, 2273: true,
	2274: true, 2275: true, 2468: true, 2567: true, 2568: true,
}

var handbookTroops = map[int]handbookTroop{
	2204: {boss: handbookStrength{4000, 0, 0}, helper: handbookStrength{4000, 0, 0}},
	2205: {boss: handbookStrength{5500, 0, 0}, helper: handbookStrength{5500, 0, 0}},
	2206: {boss: handbookStrength{7000, 0, 0}, helper: handbookStrength{7000, 0, 0}},
	2207: {boss: handbookStrength{8500, 0, 0}, helper: handbookStrength{8500, 0, 0}},
	2208: {boss: handbookStrength{7500, 0, 0}, helper: handbookStrength{7500, 0, 0}},
	2209: {boss: handbookStrength{11000, 0, 0}, helper: handbookStrength{11000, 0, 0}},
	2210: {boss: handbookStrength{13000, 0, 0}, helper: handbookStrength{13000, 0, 0}},
	2211: {boss: handbookStrength{12000, 0, 0}, helper: handbookStrength{12000, 0, 0}},
	2212: {boss: handbookStrength{11520, 0, 0}, helper: handbookStrength{6912, 0, 0}},
	2213: {boss: handbookStrength{11520, 0, 0}, helper: handbookStrength{6912, 0, 0}},
	2214: {boss: handbookStrength{19500, 0, 0}, helper: handbookStrength{11700, 0, 0}},
	2215: {boss: handbookStrength{19500, 0, 0}, helper: handbookStrength{11700, 0, 0}},
	2216: {boss: handbookStrength{31080, 0, 0}, helper: handbookStrength{18648, 0, 0}},
	2217: {boss: handbookStrength{31080, 0, 0}, helper: handbookStrength{18648, 0, 0}},
	2218: {boss: handbookStrength{69060, 0, 0}, helper: handbookStrength{41436, 0, 0}},
	2219: {boss: handbookStrength{97620, 0, 0}, helper: handbookStrength{58572, 0, 0}},
	2220: {boss: handbookStrength{134340, 0, 0}, helper: handbookStrength{80604, 0, 0}},
	2221: {boss: handbookStrength{134340, 0, 0}, helper: handbookStrength{80604, 0, 0}},
	2222: {boss: handbookStrength{180540, 0, 0}, helper: handbookStrength{108324, 0, 0}},
	2223: {boss: handbookStrength{180540, 0, 0}, helper: handbookStrength{108324, 0, 0}},
	2224: {boss: handbookStrength{237840, 0, 0}, helper: handbookStrength{142704, 0, 0}},
	2225: {boss: handbookStrength{237840, 0, 0}, helper: handbookStrength{142704, 0, 0}},
	2226: {boss: handbookStrength{237840, 0, 0}, helper: handbookStrength{142704, 0, 0}},
	2227: {boss: handbookStrength{307740, 0, 0}, helper: handbookStrength{184644, 0, 0}},
	2228: {boss: handbookStrength{307740, 0, 0}, helper: handbookStrength{184644, 0, 0}},
	2229: {boss: handbookStrength{392100, 0, 0}, helper: handbookStrength{235260, 0, 0}},
	2230: {boss: handbookStrength{392100, 0, 0}, helper: handbookStrength{235260, 0, 0}},
	2231: {boss: handbookStrength{492660, 0, 0}, helper: handbookStrength{295596, 0, 0}},
	2232: {boss: handbookStrength{492660, 0, 0}, helper: handbookStrength{295596, 0, 0}},
	2233: {boss: handbookStrength{612000, 7811, 14468}, helper: handbookStrength{367200, 7811, 14468}},
	2234: {boss: handbookStrength{612000, 12155, 14468}, helper: handbookStrength{367200, 12155, 14468}},
	2235: {boss: handbookStrength{666000, 16823, 22327}, helper: handbookStrength{399600, 16823, 22327}},
	2236: {boss: handbookStrength{666000, 7987, 14765}, helper: handbookStrength{399600, 12551, 12551}},
	2237: {boss: handbookStrength{750000, 17320, 23024}, helper: handbookStrength{450000, 17320, 23024}},
	2238: {boss: handbookStrength{750000, 17519, 23024}, helper: handbookStrength{450000, 17519, 23024}},
	2239: {boss: handbookStrength{912000, 18216, 25616}, helper: handbookStrength{547200, 10867, 10867}},
	2240: {boss: handbookStrength{912000, 18216, 22327}, helper: handbookStrength{547200, 10472, 10472}},
	2241: {boss: handbookStrength{1098000, 19112, 21928}, helper: handbookStrength{658800, 26589, 26589}},
	2242: {boss: handbookStrength{1098000, 19610, 26913}, helper: handbookStrength{658800, 19610, 26913}},
	2243: {boss: handbookStrength{1314000, 75848, 94360}, helper: handbookStrength{788400, 75848, 94360}},
	2244: {boss: handbookStrength{1314000, 20108, 18443}, helper: handbookStrength{788400, 20108, 18443}},
	2245: {boss: handbookStrength{1404000, 20407, 29606}, helper: handbookStrength{842400, 20407, 29606}},
	2246: {boss: handbookStrength{1404000, 77247, 76865}, helper: handbookStrength{842400, 77247, 76865}},
	2247: {boss: handbookStrength{1554000, 31979, 39790}, helper: handbookStrength{932400, 17121, 17121}},
	2248: {boss: handbookStrength{1554000, 21802, 30804}, helper: handbookStrength{932400, 12749, 12749}},
	2249: {boss: handbookStrength{1608000, 21204, 30704}, helper: handbookStrength{964800, 21204, 30704}},
	2250: {boss: handbookStrength{1830000, 33277, 41488}, helper: handbookStrength{1098000, 17718, 17718}},
	2251: {boss: handbookStrength{1830000, 33277, 50979}, helper: handbookStrength{1098000, 33277, 50979}},
	2252: {boss: handbookStrength{1950000, 22500, 35096}, helper: handbookStrength{1170000, 14040, 14040}},
	2253: {boss: handbookStrength{2142000, 46562, 56075}, helper: handbookStrength{1285200, 46562, 56075}},
	2254: {boss: handbookStrength{2142000, 34675, 53077}, helper: handbookStrength{1285200, 34675, 53077}},
	2255: {boss: handbookStrength{2490000, 48461, 49480}, helper: handbookStrength{1494000, 28984, 28984}},
	2256: {boss: handbookStrength{2880000, 50260, 66469}, helper: handbookStrength{1728000, 50260, 66469}},
	2257: {boss: handbookStrength{2880000, 50859, 72867}, helper: handbookStrength{1728000, 50859, 72867}},
	2258: {boss: handbookStrength{3318000, 52658, 75466}, helper: handbookStrength{1990800, 52658, 75466}},
	2259: {boss: handbookStrength{3318000, 52058, 68868}, helper: handbookStrength{1990800, 52058, 68868}},
	2260: {boss: handbookStrength{3798000, 49560, 49560}, helper: handbookStrength{2278800, 33377, 33377}},
	2261: {boss: handbookStrength{3798000, 54557, 78065}, helper: handbookStrength{2278800, 29284, 29284}},
	2455: {boss: handbookStrength{4332000, 55756, 73666}, helper: handbookStrength{2599200, 29783, 29783}},
	2456: {boss: handbookStrength{4332000, 56356, 80764}, helper: handbookStrength{2599200, 32278, 32278}},
	2457: {boss: handbookStrength{4914000, 57555, 76065}, helper: handbookStrength{2948400, 32378, 32378}},
	2458: {boss: handbookStrength{4914000, 58255, 83363}, helper: handbookStrength{2948400, 27787, 27787}},
	2262: {boss: handbookStrength{0, 58854, 58854}, helper: handbookStrength{0, 4743, 4743}},
	2263: {boss: handbookStrength{0, 63852, 63852}, helper: handbookStrength{0, 39769, 39769}},
	2264: {boss: handbookStrength{0, 71349, 71349}, helper: handbookStrength{0, 71349, 71349}},
	2265: {boss: handbookStrength{12990000, 68250, 68250}, helper: handbookStrength{7794000, 41067, 41067}},
	2266: {boss: handbookStrength{12990000, 68250, 68250}, helper: handbookStrength{7794000, 49460, 49460}},
	2267: {boss: handbookStrength{12990000, 68250, 68250}, helper: handbookStrength{7794000, 42266, 42266}},
	2268: {boss: handbookStrength{12990000, 68250, 68250}, helper: handbookStrength{7794000, 45463, 45463}},
	2269: {boss: handbookStrength{0, 37471, 37471}, helper: handbookStrength{0, 44364, 44364}},
	2270: {boss: handbookStrength{0, 102941, 102941}, helper: handbookStrength{0, 73149, 73149}},
	2271: {boss: handbookStrength{0, 24494, 24494}, helper: handbookStrength{0, 15033, 15033}},
	2272: {boss: handbookStrength{0, 17320, 17320}, helper: handbookStrength{0, 22201, 22201}},
	2273: {boss: handbookStrength{0, 106941, 106941}, helper: handbookStrength{0, 85845, 85845}},
	2274: {boss: handbookStrength{0, 117939, 117939}, helper: handbookStrength{0, 117939, 117939}},
	2275: {boss: handbookStrength{0, 200932, 200932}, helper: handbookStrength{0, 200932, 200932}},
	2468: {boss: handbookStrength{0, 143936, 143936}, helper: handbookStrength{0, 27787, 27787}},
	2567: {boss: handbookStrength{0, 452927, 452927}, helper: handbookStrength{0, 452927, 452927}},
	2568: {boss: handbookStrength{0, 475927, 475927}, helper: handbookStrength{0, 475927, 475927}},
}

func handbookMember(nid int, member NPCTemplateData) NPCTemplateData {
	troop, ok := handbookTroops[nid]
	if !ok {
		return member
	}
	strength := troop.boss
	if member.BossFlag == handbookHelperRow {
		strength = troop.helper
	}
	member.Life = strength.life
	if strength.attack > 0 {
		member.Attack, member.MagicAttack = strength.attack, strength.magic
		member.AttackScale = 1 + solvedPerLevel*float64(member.Level)
	}
	if scaledHighBosses[nid] {
		member.Life = int(float64(member.Life) * highBossScale)
		member.DamageScale = highBossScale
	}
	return member
}
