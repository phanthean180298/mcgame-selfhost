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
	2233: {boss: handbookStrength{612000, 8700, 15500}, helper: handbookStrength{367200, 8700, 15500}},
	2234: {boss: handbookStrength{612000, 13100, 15500}, helper: handbookStrength{367200, 13100, 15500}},
	2235: {boss: handbookStrength{666000, 17800, 23400}, helper: handbookStrength{399600, 17800, 23400}},
	2236: {boss: handbookStrength{666000, 8880, 15800}, helper: handbookStrength{399600, 13500, 13500}},
	2237: {boss: handbookStrength{750000, 18300, 24100}, helper: handbookStrength{450000, 18300, 24100}},
	2238: {boss: handbookStrength{750000, 18500, 24100}, helper: handbookStrength{450000, 18500, 24100}},
	2239: {boss: handbookStrength{912000, 19200, 26700}, helper: handbookStrength{547200, 11800, 11800}},
	2240: {boss: handbookStrength{912000, 19200, 23400}, helper: handbookStrength{547200, 11400, 11400}},
	2241: {boss: handbookStrength{1098000, 20100, 23000}, helper: handbookStrength{658800, 27600, 27600}},
	2242: {boss: handbookStrength{1098000, 20600, 28000}, helper: handbookStrength{658800, 20600, 28000}},
	2243: {boss: handbookStrength{1314000, 76900, 95500}, helper: handbookStrength{788400, 76900, 95500}},
	2244: {boss: handbookStrength{1314000, 21100, 19500}, helper: handbookStrength{788400, 21100, 19500}},
	2245: {boss: handbookStrength{1404000, 21400, 30700}, helper: handbookStrength{842400, 21400, 30700}},
	2246: {boss: handbookStrength{1404000, 78300, 78000}, helper: handbookStrength{842400, 78300, 78000}},
	2247: {boss: handbookStrength{1554000, 33000, 40900}, helper: handbookStrength{932400, 18100, 18100}},
	2248: {boss: handbookStrength{1554000, 22800, 31900}, helper: handbookStrength{932400, 13700, 13700}},
	2249: {boss: handbookStrength{1608000, 22200, 31800}, helper: handbookStrength{964800, 22200, 31800}},
	2250: {boss: handbookStrength{1830000, 34300, 42600}, helper: handbookStrength{1098000, 18700, 18700}},
	2251: {boss: handbookStrength{1830000, 34300, 52100}, helper: handbookStrength{1098000, 34300, 52100}},
	2252: {boss: handbookStrength{1950000, 23500, 36200}, helper: handbookStrength{1170000, 15000, 15000}},
	2253: {boss: handbookStrength{2142000, 47600, 57200}, helper: handbookStrength{1285200, 47600, 57200}},
	2254: {boss: handbookStrength{2142000, 35700, 54200}, helper: handbookStrength{1285200, 35700, 54200}},
	2255: {boss: handbookStrength{2490000, 49500, 50600}, helper: handbookStrength{1494000, 30000, 30000}},
	2256: {boss: handbookStrength{2880000, 51300, 67600}, helper: handbookStrength{1728000, 51300, 67600}},
	2257: {boss: handbookStrength{2880000, 51900, 74000}, helper: handbookStrength{1728000, 51900, 74000}},
	2258: {boss: handbookStrength{3318000, 53700, 76600}, helper: handbookStrength{1990800, 53700, 76600}},
	2259: {boss: handbookStrength{3318000, 53100, 70000}, helper: handbookStrength{1990800, 53100, 70000}},
	2260: {boss: handbookStrength{3798000, 50600, 50600}, helper: handbookStrength{2278800, 34400, 34400}},
	2261: {boss: handbookStrength{3798000, 55600, 79200}, helper: handbookStrength{2278800, 30300, 30300}},
	2455: {boss: handbookStrength{4332000, 56800, 74800}, helper: handbookStrength{2599200, 30800, 30800}},
	2456: {boss: handbookStrength{4332000, 57400, 81900}, helper: handbookStrength{2599200, 33300, 33300}},
	2457: {boss: handbookStrength{4914000, 58600, 77200}, helper: handbookStrength{2948400, 33400, 33400}},
	2458: {boss: handbookStrength{4914000, 59300, 84500}, helper: handbookStrength{2948400, 28800, 28800}},
	2262: {boss: handbookStrength{0, 59900, 59900}, helper: handbookStrength{0, 5550, 5550}},
	2263: {boss: handbookStrength{0, 64900, 64900}, helper: handbookStrength{0, 40800, 40800}},
	2264: {boss: handbookStrength{0, 72400, 72400}, helper: handbookStrength{0, 72400, 72400}},
	2265: {boss: handbookStrength{12990000, 69300, 69300}, helper: handbookStrength{7794000, 42100, 42100}},
	2266: {boss: handbookStrength{12990000, 69300, 69300}, helper: handbookStrength{7794000, 50500, 50500}},
	2267: {boss: handbookStrength{12990000, 69300, 69300}, helper: handbookStrength{7794000, 43300, 43300}},
	2268: {boss: handbookStrength{12990000, 69300, 69300}, helper: handbookStrength{7794000, 46500, 46500}},
	2269: {boss: handbookStrength{0, 38500, 38500}, helper: handbookStrength{0, 45400, 45400}},
	2270: {boss: handbookStrength{0, 104000, 104000}, helper: handbookStrength{0, 74200, 74200}},
	2271: {boss: handbookStrength{0, 25500, 25500}, helper: handbookStrength{0, 16000, 16000}},
	2272: {boss: handbookStrength{0, 18300, 18300}, helper: handbookStrength{0, 23200, 23200}},
	2273: {boss: handbookStrength{0, 108000, 108000}, helper: handbookStrength{0, 86900, 86900}},
	2274: {boss: handbookStrength{0, 119000, 119000}, helper: handbookStrength{0, 119000, 119000}},
	2275: {boss: handbookStrength{0, 202000, 202000}, helper: handbookStrength{0, 202000, 202000}},
	2468: {boss: handbookStrength{0, 145000, 145000}, helper: handbookStrength{0, 28800, 28800}},
	2567: {boss: handbookStrength{0, 454000, 454000}, helper: handbookStrength{0, 454000, 454000}},
	2568: {boss: handbookStrength{0, 477000, 477000}, helper: handbookStrength{0, 477000, 477000}},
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
