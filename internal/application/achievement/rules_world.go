// Open-sourced by BaoLT

// The second half of the requirements: quests, life skills, other players, arenas and events, and the long series that
// differ only in a number (star palaces, corridor floors, books of treasures, shapes).
package achievement

import "fmt"

const (
	senseLevels   = 11
	allBlackStone = 20
	gardenDayOne  = 1
)

var bookSizes = []int64{216, 72, 72, 72, 72, 36, 36, 36, 36, 36, 36}

var questRules = map[int]rule{
	125: at(1, "signins"), 126: at(50, "signins"), 127: at(200, "signins"), 128: at(400, "signins"),
	213: at(1, "quest:3821"), 214: at(1, "quest:1463"), 215: at(1, "quest:3992"), 226: at(1, "quest:2579"),
	396: at(1, "quest:5188"), 397: at(1, "quest:5243"), 517: at(1, "quest:5452"),
	248: at(50, "quests"), 249: at(500, "quests"), 250: at(1000, "quests"), 251: at(5000, "quests"),
	254: at(1, "task:2"), 255: at(5, "day.bounty^"), 256: run(30, "bounty", 5), 257: at(20, "day.class^"), 258: run(10, "class", 20),
	259: at(1, "quest:686", "quest:687", "quest:688", "quest:689", "quest:690", "quest:691"),
	260: at(1, "quest:677"), 261: at(1, "quest:2471"), 262: at(1, "quest:4045"), 511: at(1, "quest:5414"),
	263: at(1, "quest:170"), 264: at(1, "quest:1134"), 265: at(1, "quest:1256"), 266: at(1, "quest:1299"), 267: at(1, "quest:1366"), 268: at(1, "quest:3380"), 269: at(1, "quest:4649"),
	122: at(1, "task:5"), 123: at(7, "task:5"), 124: at(30, "task:5"),
	221: at(1, "task:19"), 222: at(1, "task:20"), 223: at(1, "task:3"),
	244: at(1, "task:13"), 245: at(1, "task:14"), 246: at(1, "task:15"), 247: at(1, "task:16"), 337: at(5, "task:16"), 338: at(10, "task:16"),
	270: at(5, "use:3389"), 271: at(50, "use:3389"),
}

var lifeRules = map[int]rule{
	272: at(1, "food+"), 273: at(30, "food#"), 277: at(1, "drug+"), 278: at(30, "drug#"),
	274: at(5, "cook#"), 275: at(25, "cook#"), 279: at(5, "brew#"), 280: at(15, "brew#"), 276: at(35, "dishes_known"),
	281: at(1, "known:5048"), 282: at(1, "known:5050"), 283: at(1, "known:5054"), 284: at(1, "known:5056"), 285: at(1, "known:5059"), 286: at(1, "known:5220"),
	287: at(12, "fish#"), 288: at(5000, "fish+"), 290: at(15, "herb#"), 291: at(5000, "herb+"), 292: at(15, "plant#"),
	293: at(1, "steal_crop+"), 294: at(100, "steal_crop+"),
	295: at(1, "life_best"), 301: at(6, "life_best"),
	296: at(1, "life:15"), 297: at(1, "life:16"), 298: at(1, "life:14"), 299: at(1, "life:18"), 300: at(1, "life:17"),
	399: at(61, "estate_exp"), 400: at(1921, "estate_exp"), 401: at(4, "estate_land"), 402: at(8, "estate_land"), 403: at(16, "estate_land"),
	404: run(15, "garden", gardenDayOne), 405: run(60, "garden", gardenDayOne),
	406: run(7, "steal", 1), 407: run(30, "steal", 1), 408: run(90, "steal", 1), 409: at(30, "day.steal^"), 410: at(60, "day.steal^"),
}

var peopleRules = map[int]rule{
	111: at(1, "friends"), 112: at(80, "friends"), 113: at(1, "students"), 114: at(30, "students"),
	115: at(1, "guild"), 116: at(100000, "guild_points"), 117: at(1000000, "guild_points"), 118: at(10000000, "guild_points"),
	131: at(1, "wedding:1"), 132: at(1, "wedding:2"), 133: at(1, "wedding:3"), 346: at(3, "weddings"), 347: at(5, "weddings"),
	348: at(5, "wedding_guest#"), 349: at(10, "wedding_guest#"), 350: at(15, "wedding_guest#"),
	356: at(90, "married_days"), 357: at(180, "married_days"), 358: at(360, "married_days"), 359: at(720, "married_days"),
}

var arenaRules = map[int]rule{
	151: at(5, "duel_win+"), 152: at(50, "duel_win+"), 153: at(500, "duel_win+"), 154: at(1000, "duel_win+"),
	155: at(1, "duel+"), 156: at(5, "duel+"), 157: at(10, "duel+"),
	185: at(1, "fight_win+"), 186: at(10, "fight_win+"), 187: at(100, "fight_win+"), 188: at(1000, "fight_win+"), 189: at(10000, "fight_win+"),
	344: at(1, "treasure_win+"), 345: at(1, "treasure_win+"),
	411: at(1, "pet_arena_wins"), 412: at(70, "pet_arena_wins"), 413: at(700, "pet_arena_wins"), 414: at(7000, "pet_arena_wins"),
	415: run(3, "petwin", 15), 416: run(5, "petwin", 20), 417: run(7, "petwin", 20),
}

var activityRules = map[int]rule{
	216: at(20, "tower"), 217: at(50, "tower"), 218: at(100, "tower"), 219: at(150, "tower"), 220: at(180, "tower"),
	333: at(181, "tower"), 334: at(190, "tower"), 335: at(230, "tower"), 336: at(280, "tower"),
	389: at(3, "quiz+"), 390: at(1, "quiz_first+"), 391: at(10, "quiz_first+"),
	519: at(10, "best.arena:0"), 520: at(60, "best.arena:0"), 521: at(120, "best.arena:0"), 538: at(1, "task:36"),
	555: at(1000, "points"), 556: at(3000, "points"), 557: at(6000, "points"), 558: at(12000, "points"), 559: at(15000, "points"),
	562: at(1, "mirage_first+"), 563: at(20, "best.mirage:0"), 564: at(1, "mirage_jump:1"), 565: at(1, "mirage_jump:12"),
	566: at(100, "chest:2078"), 567: at(100, "chest:2079"),
	576: at(65, "trial:1"), 577: at(65, "trial:2"), 578: at(65, "trial:3"), 579: at(65, "trial:4"), 580: at(65, "trial:5"),
	581: at(10, "plaza_push+"), 582: at(1, "title:325"), 583: at(1, "title:326"), 584: at(1, "title:327"), 585: at(100, "best.plaza:0"),
	586: at(10, "plaza_first+"), 587: at(100, "plaza_mine+"),
	588: at(20, "best.combo:0"), 589: at(15, "best.combo:0"), 590: at(10, "best.combo:0"), 591: at(5, "best.combo:0"),
	709: at(allBlackStone, "heiyaoshi"), 758: at(1, "figure:16", "figure:17"), 759: at(1, "figure:18", "figure:19"),
	734: at(1, "figure:11"), 735: at(1, "figure:12"), 736: at(1, "figure:13"),
	751: at(9, "corridor"), 752: at(10, "corridor"), 760: at(11, "corridor"),
	741: at(1, "shape:13"), 742: at(1, "shape:14"), 743: at(1, "shape:15"), 744: at(1, "shape:16"),
	754: at(1, "shape:17"), 755: at(1, "shape:18"), 756: at(1, "shape:19"), 757: at(1, "shape:20"),
}

func palaceRules() map[int]rule {
	made := map[int]rule{}
	order := []int{9, 2, 4, 12, 6, 11, 1, 10, 7, 5, 8, 3}
	last := len(order) - 1
	won := make([]string, 0, len(order))
	for i, palace := range order {
		easy, hard, top := fmt.Sprintf("palace:1:%d", palace), fmt.Sprintf("palace:6:%d", palace), fmt.Sprintf("palace:12:%d", palace)
		won = append(won, easy)
		made[426+i], made[438+last-i], made[450+last-i] = at(1, easy), at(1, hard), at(1, top)
		made[463+2*i], made[464+2*i], made[487+i] = at(1, hard), at(1, top), at(1, top)
	}
	made[425] = at(1, won...)
	return made
}

func seriesRules() map[int]rule {
	made := map[int]rule{}
	for i := range 7 {
		made[652+i] = at(int64((i+1)*senseLevels), "awaken")
	}
	for i := range 8 {
		evolved := at(10, fmt.Sprintf("evolved:%d", i+1))
		made[539+i], made[547+i] = evolved, evolved
		made[659+i] = at(int64(i+1), "corridor")
	}
	for i := range 6 {
		made[636+i] = at(12, fmt.Sprintf("gear_elem:%d", i+1))
		made[644+i] = at(8, fmt.Sprintf("pet_gear_elem:%d", i+1))
	}
	for i, size := range bookSizes {
		made[676+i] = at(size, fmt.Sprintf("book:%d", i+1))
	}
	for i := range 4 {
		made[687+i], made[695+i], made[691+i] = at(1, fmt.Sprintf("shape:%d", i+1)), at(1, fmt.Sprintf("shape:%d", i+5)), at(1, fmt.Sprintf("shape:%d", i+9))
	}
	for i := range 10 {
		made[699+i] = at(int64(i+1), "heiyaoshi")
		requirement := 715 + i
		if i == 9 {
			requirement = 725
		}
		made[requirement] = at(1, fmt.Sprintf("figure:%d", i+1))
	}
	made[675] = at(int64(len(bookSizes)), "books_full")
	return made
}
