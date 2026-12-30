// Items that start a long buff: food, experience books and encounter books. The buff rows hold the strength; how long it
// lasts is stated only in the item's original text (the info column), so it is written here. Food without
// a buff of its own name uses the buff with the same icon or the same stated numbers. Food that states no
// length and food against ghosts are left out (food for pets: effect_pet_food.go), so their use is refused.
// Using a second one early adds to what is left. Encounter books and food from 1000001 are our own longer ones, sold for
// silver in shops 137 and 138; the food has the strength of the original food of one hour.
package item

import (
	"context"
	"errors"
	"time"

	appbuff "mcgame-server/internal/application/buff"
	domainbuff "mcgame-server/internal/domain/buff"
	pkgerrors "mcgame-server/pkg/errors"
)

const foodBattles = 5

const (
	quarterHour = 15 * time.Minute
	halfHour    = 30 * time.Minute
)

type longBuffRule struct {
	buffID  int
	battles int
	length  time.Duration
}

var battleFoods = map[int]int{
	105: 268, 259: 269, 260: 291, 261: 311, 262: 312, 263: 292, 264: 271, 265: 272, 266: 288,
	267: 274, 268: 275, 269: 287, 5000: 70001,
}

var timedFoods = map[time.Duration]map[int]int{
	quarterHour: {
		1519: 883, 1520: 884, 1521: 885, 1522: 886, 1523: 887,
		1676: 1169, 1677: 1170, 1678: 1171, 1679: 1172, 1680: 1173,
		1690: 1183, 1694: 1184, 1695: 1185, 1696: 1186,
		1858: 1231, 1859: 1232, 1860: 1233,
		2069: 1376, 2070: 1377, 2071: 1378, 2072: 1379, 2073: 1380,
		3912: 2705, 3913: 2706, 3915: 2708,
	},
	halfHour: {
		2415: 1691, 2416: 1692, 2417: 1693, 2418: 1696, 2419: 1697, 2420: 1699, 2421: 1700,
		2422: 1701, 2423: 1702, 2424: 1703,
		2562: 1764, 2563: 1765, 2564: 1766, 2565: 1767, 2566: 1768,
		3475: 2375, 3905: 2700, 3906: 2701, 3907: 2702, 3908: 2703,
		4580: 2854, 4581: 2855, 4582: 2856, 4583: 2857, 4584: 2858, 6267: 3316,
		6863: 3393, 6864: 3394, 6865: 3395, 6866: 3396, 6867: 3397,
	},
	time.Hour: {
		307: 1404, 374: 327, 376: 329, 378: 292, 380: 271, 381: 272, 382: 287, 383: 288, 384: 294,
		1638: 1041, 1639: 1042, 1640: 1043, 2536: 1716, 2690: 1870, 2706: 1865, 3298: 2263,
		4149: 2836, 4150: 2837, 4151: 2838,
		1856: appbuff.ExpFourfold, 3916: appbuff.ExpMooncake,
	},
	2 * time.Hour: {3439: 2339},
	3 * time.Hour: {
		375: 328, 377: 330, 379: 292,
		1000008: 287, 1000011: 288, 1000014: 294, 1000017: 1404, 1000022: 272, 1000025: 327,
		1000028: 329,
	},
	6 * time.Hour: {
		2051:    1381,
		1000009: 287, 1000012: 288, 1000015: 294, 1000018: 1404, 1000020: 292, 1000023: 272,
		1000026: 327, 1000029: 329,
	},
	12 * time.Hour: {
		1000010: 287, 1000013: 288, 1000016: 294, 1000019: 1404, 1000021: 292, 1000024: 272,
		1000027: 327, 1000030: 329,
	},
}

var expBooks = map[int]longBuffRule{
	298:  {buffID: appbuff.ExpHalfMore, length: time.Hour},
	368:  {buffID: appbuff.ExpHalfMore, length: 3 * time.Hour},
	369:  {buffID: appbuff.ExpHalfMore, length: 12 * time.Hour},
	1140: {buffID: appbuff.ExpTriple, length: time.Hour},
	1141: {buffID: appbuff.ExpTriple, length: 3 * time.Hour},
	1142: {buffID: appbuff.ExpFivefold, length: time.Hour},
	1143: {buffID: appbuff.ExpFivefold, length: 3 * time.Hour},
	2274: {buffID: appbuff.PetExpTriple, length: time.Hour},
	2275: {buffID: appbuff.PetExpTriple, length: 3 * time.Hour},
}

var encounterBooks = map[int]longBuffRule{
	327:  {buffID: appbuff.NoEncounter, length: quarterHour},
	328:  {buffID: appbuff.SureEncounter, length: quarterHour},
	329:  {buffID: appbuff.SureEncounter, length: time.Hour},
	2053: {buffID: appbuff.EncounterInPlace, length: quarterHour},
	1857: {buffID: appbuff.EncounterInPlace, length: time.Hour},
	1872: {buffID: appbuff.EncounterInPlace, length: 3 * time.Hour},
	1873: {buffID: appbuff.EncounterInPlace, length: 6 * time.Hour},
	2055: {buffID: appbuff.FullEncounter, length: quarterHour},
	2056: {buffID: appbuff.FullEncounter, length: time.Hour},

	1000001: {buffID: appbuff.EncounterInPlace, length: 12 * time.Hour},
	1000002: {buffID: appbuff.FullEncounter, length: 3 * time.Hour},
	1000003: {buffID: appbuff.FullEncounter, length: 6 * time.Hour},
	1000004: {buffID: appbuff.FullEncounter, length: 12 * time.Hour},
	1000005: {buffID: appbuff.SureEncounter, length: 3 * time.Hour},
	1000006: {buffID: appbuff.SureEncounter, length: 6 * time.Hour},
	1000007: {buffID: appbuff.SureEncounter, length: 12 * time.Hour},
}

func foodRule(templateID int) (longBuffRule, bool) {
	if buffID, ok := battleFoods[templateID]; ok {
		return longBuffRule{buffID: buffID, battles: foodBattles}, true
	}
	for length, foods := range timedFoods {
		if buffID, ok := foods[templateID]; ok {
			return longBuffRule{buffID: buffID, length: length}, true
		}
	}
	return longBuffRule{}, false
}

func (s *Service) startLongBuff(ctx context.Context, characterID int64, source string, rule longBuffRule) (*ItemEffectResult, error) {
	if s == nil || s.buffService == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	request := appbuff.AddRequest{
		BuffID:   rule.buffID,
		BuffType: domainbuff.TypeTimed,
		Source:   source,
		Duration: rule.length,
		Extend:   true,
	}
	if rule.battles > 0 {
		request.BuffType, request.BattlesLeft = domainbuff.TypeBattle, &rule.battles
	}
	started, err := s.buffService.AddOrRefresh(ctx, characterID, request)
	if errors.Is(err, appbuff.ErrBuffOtherLength) {
		return nil, pkgerrors.ErrCannotStack
	}
	if err != nil {
		return nil, err
	}
	result := NewEffectResult()
	result.GrantedBuffs = []*domainbuff.Buff{started}
	result.RefreshCharacterView = true
	return result, nil
}
