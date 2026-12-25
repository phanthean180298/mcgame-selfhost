// Open-sourced by BaoLT

// What each requirement of the original (data_tbl_achievement_require, by its id) asks for, as facts of facts.go and
// of player.achievement_facts. A requirement that is not here cannot be counted by the server yet: the list and the
// reasons are in docs/memory/achievement-system.md. Fights, pets and character are here, the rest in rules_world.go.
package achievement

import (
	"fmt"
	"maps"
)

type rule struct {
	need   int64
	facts  []string
	every  bool
	streak string
	perDay int64
}

func at(need int64, facts ...string) rule    { return rule{need: need, facts: facts} }
func every(need int64, facts ...string) rule { return rule{need: need, facts: facts, every: true} }
func run(days int64, kind string, perDay int64) rule {
	return rule{need: days, streak: dayPrefix + kind, perDay: perDay}
}

var (
	fourGods   = []string{"kill:141", "kill:142", "kill:143", "kill:144"}
	fourDemons = []string{"kill:127", "kill:130", "kill:131", "kill:592"}
	rules      = allRules()
)

func allRules() map[int]rule {
	all := make(map[int]rule)
	for _, part := range []map[int]rule{characterRules, gearRules, petRules, bossRules, questRules, lifeRules, peopleRules, arenaRules, activityRules, palaceRules(), seriesRules()} {
		maps.Copy(all, part)
	}
	return all
}

var characterRules = map[int]rule{
	1: at(10, "level"), 2: at(50, "level"), 3: at(100, "level"), 4: at(140, "level"), 510: at(150, "level"), 535: at(1, "rebirth"),
	5: at(1, "skill:2"), 6: at(3, "skill:5"), 7: at(5, "skill:9"),
	9:  at(1, "train_body", "train_magic", "train_life", "train_speed"),
	10: at(5, "train_body"), 11: at(5, "train_magic"), 12: at(5, "train_life"), 13: at(5, "train_speed"),
	14:  at(8, "train_body", "train_magic", "train_life", "train_speed"),
	303: at(10, "train_body"), 304: at(10, "train_magic"), 305: at(10, "train_life"), 306: at(10, "train_speed"),
	17: at(8888, "money_bind"), 18: at(888888, "money_bind"), 19: at(888888888, "money_bind"), 20: at(28888, "gold_bind"),
	21: at(8889, "best.spent:0"), 22: at(1, "poor"),
	47: at(40000, "best.defence:0"), 48: at(40000, "best.magic_defence:0"), 49: at(15000, "best.speed:0"),
	50: at(5, "titles"), 51: at(10, "titles"), 52: at(15, "titles"),
	53: at(8, "login_days"), 54: at(28, "login_days"), 55: at(88, "login_days"), 56: at(218, "login_days"),
	423: at(588, "login_days"), 424: at(988, "login_days"),
	57: at(2, "bags"), 58: at(2, "banks"),
	100: at(7, "pet_places"), 101: at(30, "pet_places"), 395: at(60, "pet_places"),
	134: at(10000, "honor"), 135: at(30000, "honor"), 136: at(100000, "honor"), 137: at(200000, "honor"),
	142: at(500, "pop"), 143: at(2000, "pop"), 144: at(5000, "pop"), 145: at(10000, "pop"),
	146: at(500, "fame"), 147: at(2000, "fame"), 148: at(5000, "fame"), 149: at(10000, "fame"),
	392: at(500, "unpop"), 393: at(5000, "unpop"), 394: at(10000, "unpop"),
	150: at(1, "use:2126"), 376: at(1, "use:2844"), 421: at(720, "vitality"),
	170: at(1, "title:19"), 171: at(1, "title:20"), 172: at(1, "title:21"), 173: at(1, "title:48"),
	174: at(1, "title:22"), 175: at(1, "title:23"), 176: at(1, "title:24"),
	177: at(1, "title:25"), 178: at(1, "title:26"), 179: at(1, "title:27"),
	180: at(1, "title:28"), 181: at(1, "title:29"), 182: at(1, "title:30"),
	384: at(1, "title:143"), 383: at(1, "title:144"),
}

var gearRules = map[int]rule{
	23: at(1, "fashion"), 24: at(1, "weapon"), 25: at(3, "sub_weapons"), 26: at(1, "flyer"), 593: at(1, "sub_weapons"),
	27:  at(1, worn(1985, 1347, 1693, 1254)...),
	28:  at(1, worn(1997, 1633, 1434)...),
	342: at(1, worn(1984, 1346, 1640, 1692)...),
	377: at(1, worn(1995, 1626, 1628)...),
	378: at(1, worn(1996, 1625, 1627, 1828)...),
	499: at(1, worn(1994, 1804, 1805)...),
	515: at(1, worn(1990, 1991, 1848, 1849, 1850, 1851)...),
	516: at(1, worn(1992, 1993, 1844, 1845, 1846, 1847)...),
	569: at(1, worn(1987, 1947, 1948)...),
	710: at(1, worn(2053, 2041)...),
	711: at(1, worn(2052, 2057, 2040)...),
	36:  at(1, worn(1975, 1852, 1853)...),
	37:  at(1, worn(1974, 1435, 1436)...),
	38:  at(1, worn(1972, 1636, 1637)...),
	29:  at(5, "gear:2"), 30: at(5, "gear:3"), 31: at(5, "gear:4"), 32: at(5, "gear:5"), 33: at(1, "gear_signed"), 35: at(12, "gear:5"),
	360: at(1, "wing"), 361: at(3, "wing"), 362: at(4, "wing"), 363: at(5, "wing"),
	364: at(3, "worn:1676"), 365: at(3, "worn:1677"), 366: at(3, "worn:1678"),
	367: at(4, "worn:1676"), 368: at(4, "worn:1677"), 369: at(4, "worn:1678"),
	370: at(5, "worn:1676"), 371: at(5, "worn:1677"), 372: at(5, "worn:1678"),
	373: at(3, "couple_wing"), 374: at(4, "couple_wing"), 375: at(5, "couple_wing"),
	512: at(20, "weapon_up"),
	611: at(1, "dresses"), 612: at(10, "dresses"), 613: at(20, "dresses"), 712: at(30, "dresses"), 713: at(40, "dresses"),
	761: at(45, "dresses"), 762: at(50, "dresses"), 763: at(55, "dresses"),
	614: at(1, "flyers"), 615: at(5, "flyers"), 616: at(10, "flyers"), 714: at(15, "flyers"), 764: at(20, "flyers"),
	617: at(1, "dress:1002"), 618: at(1, "dress:1018"), 619: at(1, "dress:1019"), 620: at(1, "dress:1020"),
	621: at(1, "dress:1022"), 622: at(1, "dress:1021"), 623: at(1, "dress:1023"),
	624: at(1, "dress:1007"), 625: at(1, "dress:1008"), 626: at(1, "dress:1009"), 627: at(1, "dress:1010"), 628: at(1, "dress:1011"), 629: at(1, "dress:1017"),
	630: at(1, "dress:2011"), 631: at(1, "dress:2012"), 632: at(1, "dress:2013"), 633: at(1, "dress:2014"), 634: at(1, "dress:2009"), 635: at(1, "dress:2010"),
	642: at(12, "gear_sub:25"), 643: at(12, "gear_sub:50"), 650: at(8, "pet_gear_sub:25"), 651: at(8, "pet_gear_sub:50"),
}

func worn(templates ...int) []string {
	names := make([]string, len(templates))
	for i, template := range templates {
		names[i] = fmt.Sprintf("worn:%d", template)
	}
	return names
}

var petRules = map[int]rule{
	59: at(30, "pet_kinds"), 60: at(10, "pet_kinds:6"), 61: at(10, "pet_kinds:4"), 62: at(15, "pet_kinds:1"), 63: at(15, "pet_kinds:2"),
	64: at(15, "pet_kinds:3"), 65: at(15, "pet_kinds:5"), 66: at(5, "pet_colors"), 71: at(6, "pet_color_classes"),
	72: at(5, "pet_color"), 73: at(5, "god_color"),
	74: at(5, "god_color:6"), 75: at(5, "god_color:4"), 76: at(5, "god_color:1"), 77: at(5, "god_color:2"), 78: at(5, "god_color:3"), 79: at(5, "god_color:5"),
	81: at(5, "pet:2"), 82: at(1, "pet_best_purple"), 83: at(1, "catch+"), 84: at(5000, "catch+"),
	85: at(8, "pet_gear:1"), 86: at(8, "pet_gear:2"), 87: at(8, "pet_gear:3"), 88: at(8, "pet_gear:4"), 513: at(1, "pet_gear:5"),
	89: at(40, "god_level"), 90: at(80, "god_level"), 91: at(140, "god_level"),
	97: at(5, "pet_skills"), 98: at(10, "pet_skills"), 99: at(15, "pet_skills"),
	106: at(1, "wish_pet:1", "wish_pet:2", "wish_pet:3", "wish_pet:4", "wish_pet:5"), 107: at(1, "wish_pet:3"), 108: at(1, "wish_pet:4"), 109: at(1, "wish_pet:5"),
	307: at(1, "pet:71"), 308: at(1, "pet:87"), 309: at(1, "pet:735"), 310: at(1, "pet:455"), 311: at(1, "pet:488"), 312: at(1, "pet:876"), 313: at(1, "pet:447"),
	314: at(1, "pet:776"), 315: at(1, "pet:721"), 316: at(1, "pet:19"), 317: at(1, "pet:722"), 318: at(1, "pet:486"), 319: at(1, "pet:487"), 343: at(1, "pet:903"),
	765: at(5, "pet:2290"), 766: at(5, "pet:2281", "pet:2282"), 768: at(5, "pet:2277"),
	667: at(25, "contract:hp"), 668: at(25, "contract:speed"), 669: at(25, "contract:physics"), 670: at(25, "contract:magic"),
	671: at(50, "contract:hp"), 672: at(50, "contract:speed"), 673: at(50, "contract:physics"), 674: at(50, "contract:magic"),
	500: at(2, "fairy:1"), 501: at(2, "fairy:6"), 502: at(2, "fairy:2"), 503: at(2, "fairy:5"), 504: at(2, "fairy:3"), 509: at(2, "fairy:4"),
	524: at(2, "fairy:7"), 536: at(2, "fairy:8"), 537: at(2, "fairy:9"), 560: at(1, "fairy:11"), 561: at(1, "fairy:10"),
	505: at(14250, "fairy_exp"), 506: at(123500, "fairy_exp"), 507: at(2, "fairy_color"), 508: at(4, "fairy_color"), 523: at(6, "fairy_skills"), 525: at(5, "fairy_looks"),
}

var bossRules = map[int]rule{
	190: at(1, "kill:144"), 191: at(1, "kill:142"), 192: at(1, "kill:141"), 193: at(1, "kill:143"),
	194: at(1, "kill:144"), 195: at(1, "kill:142"), 196: at(1, "kill:141"), 197: at(1, "kill:143"),
	198: at(1, "kill:592"), 199: at(1, "kill:127"), 200: at(1, "kill:130"), 201: at(1, "kill:131"),
	202: at(1, "kill:592"), 203: at(1, "kill:127"), 204: at(1, "kill:130"), 205: at(1, "kill:131"),
	206: at(1, "kill:542"), 207: at(1, "kill:536"), 209: at(1, "kill:786"), 210: at(1, "kill:806"), 211: at(1, "kill:753"),
	324: every(1, fourGods...), 325: every(1, fourDemons...), 326: at(1, "kill:542"),
	327: every(1, fourGods...), 328: every(1, fourDemons...), 329: at(1, "kill:542"), 330: at(1, "kill:786"), 331: at(1, "kill:806"), 332: at(1, "kill:753"),
	231: at(1, "kill:22"), 232: at(1, "kill:489"), 233: at(1, "kill:490"), 234: at(1, "kill:491"), 235: at(1, "kill:492"), 236: at(1, "kill:493"),
	237: at(1, "kill:494"), 238: at(1, "kill:495"),
	240: at(1, "kill:277"), 241: at(1, "kill:279"), 242: at(1, "kill:280"), 243: at(1, "kill:278"),
	514: at(1, "kill:1193", "kill:1194", "kill:2012"), 518: at(1, "kill:1252", "kill:1245"),
	526: at(1, "kill:1272"), 527: at(1, "kill:1274"), 528: at(1, "kill:1284"), 529: at(1, "kill:1269"), 530: at(1, "kill:1304", "kill:1303"),
	531: at(1, "kill:1300"), 532: at(1, "kill:1306"), 533: at(1, "kill:1307"), 534: at(1, "kill:1312"),
	570: at(1, "kill:1803"), 571: at(1, "kill:1846"), 572: at(1, "kill:1822"), 573: at(1, "kill:1821"), 574: at(1, "kill:1814"), 575: at(1, "kill:1833"),
}
