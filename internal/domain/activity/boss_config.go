// Open-sourced by BaoLT

// Bosses of the handbook, from the client's BOSS_DAILY_CONFIG. The numbers of fights are the owner's (29 Dec 2026)
// and differ from the original: every boss, high ones too, 4 times a day, all together 32 times a day. Both are
// changed on the admin page (handbook_boss_daily and handbook_total_daily in public.game_tuning). A VIP level adds
// to the total only, by right 29 of TBL_PM_RIGHT.
package activity

type HandbookLimits struct {
	EachBoss int
	PerDay   int
}

var DefaultHandbookLimits = HandbookLimits{EachBoss: 4, PerDay: 32}

type BossConfigEntry struct {
	IsSuper int     `json:"isSuper"`
	S       float64 `json:"s"`
	X       int     `json:"x"`
	Y       int     `json:"y"`
	Award   string  `json:"award"`
}

var commonBosses = []int{
	2204, 2205, 2206, 2207, 2208, 2209, 2210, 2211, 2212, 2213,
	2214, 2215, 2216, 2217, 2218, 2219, 2220, 2221, 2222, 2223,
	2224, 2225, 2226, 2227, 2228, 2229, 2230, 2231, 2232, 2233,
	2234, 2235, 2236, 2237, 2238, 2239, 2240, 2241, 2242, 2243,
	2244, 2245, 2246, 2247, 2248, 2249, 2250, 2251, 2252, 2253,
	2254, 2255, 2256, 2257, 2258, 2259, 2260, 2261, 2455, 2456,
	2457, 2458,
}

var superBosses = []int{
	2262, 2263, 2264, 2265, 2266, 2267, 2268, 2269, 2270, 2271, 2272, 2273, 2274, 2275, 2468, 2567, 2568,
}

var BossDailyConfigs = bossDailyConfigs()

var WildList = []int{2262, 2263, 2264, 2269, 2270, 2271, 2272, 2273, 2274, 2275, 2468}

func bossDailyConfigs() map[int]*BossConfigEntry {
	configs := make(map[int]*BossConfigEntry, len(commonBosses)+len(superBosses))
	for _, id := range commonBosses {
		configs[id] = &BossConfigEntry{S: 1.0, X: 1}
	}
	for _, id := range superBosses {
		configs[id] = &BossConfigEntry{IsSuper: 1, S: 1.0, X: 1}
	}
	configs[2263].S = 0.7
	return configs
}

func GetBossConfig(bossID int) *BossConfigEntry {
	return BossDailyConfigs[bossID]
}

func IsWildBoss(bossID int) bool {
	for _, id := range WildList {
		if id == bossID {
			return true
		}
	}
	return false
}
