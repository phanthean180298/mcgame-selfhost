// The element chain of the Marksman, held against the reference folder of Phan (Combo_Xạ_Thủ, Tỉ_Lệ_Bạo): when a skill lights,
// which element follows, what waits without a sign, and what a matched blow is worth.
// TestTheLoopsOfTheReferenceChain runs all 108 loops of part 3. Each line is: MP before the first cast divided by three, the code
// of shown (1) and hidden (0) casts, the loops as levels of Phi Vu (A is 10) with the opening before the bracket, and the HP
// divided by four. Codes that alternate name a kind of loop in the folder, so only the others are held cast by cast.
package combat

import (
	"math"
	"regexp"
	"strings"
	"testing"

	"mcgame-server/internal/domain/skill"
)

const referenceLoops = `1|0*|[2345][3452][4523][5234]|0
1|1*|1[2345]|0
2|0*|1[2345]|0
2|10*|41[2345]|0
2|1*|[2345][3452][4523][5234]|0
0|0*|[2345][3452][4523][5234]|0
1|0*|[6341][7412][2741]|0
1|10*|16[7412]|0
1|(10)*|1[6745]|0
1|(01)*|[4567][5674][6745][7456]|0
2|0*|12[3416] 123[4127] 6[7412] 745[6341] 745[2741]|0
2|10*|412[3416] 4123[4127] 56[7412] 2745[6341] 2745[2741]|0
2|(10)*|[4567][5674]|0
2|(01)*|[6745][7456]|0
0|0*|[1274][4127][4163][3416][1634]|0
0|10*|6745[6341] 6745[2741]|0
0|(10)*|[6745][7456]|0
0|(01)*|[4567][5674]|0
0|1*|6[3452] 7[4523]|0
1|0*|[6385][5638][7852][5278][2785]|0
1|10*|16[7852] 812[3856]|0
1|(10)*|[8567]|0
1|(01)*|[5678][6785][7856]|0
1|1*|8[5234]|0
2|0*|6[7852] 67[8563] 745[6385] 745[2785] 852[3856] 8523[8527] 81[2785]|0
2|10*|56[7852] 567[8563] 2745[6385] 2745[2785] 3852[3856] 38523[8527] 381[2785]|0
2|(10)*|[5678]|0
2|(01)*|[6785][7856][8567]|0
0|0*|[3856][8563][8527]|0
0|10*|6745[6385] 6745[2785] 7852[3856] 78523[8527] 781[2785]|0
0|(10)*|[6785][7856]|0
0|(01)*|[5678][8567]|0
1|0*|[A69][69A]|3
1|10*|89A2[9A6]|3
1|(10)*|[9A6]|3
2|0*|8[9A6]|3
2|(10)*|[A69] 5[9A6]|3
2|(01)*|[9A6][69A]|3
0|0*|[9A6]|3
0|10*|69A2[9A6]|3
0|(10)*|[69A] 7[9A6]|3
0|(01)*|[A69] 8[9A6]|3`

const loopCasts = 24

var (
	loopShape    = regexp.MustCompile(`(\w*)\[(\w+)\]`)
	arrowCosts   = map[rune]int{'1': 20, '2': 30, '3': 30, '4': 60, '5': 60, '6': 100, '7': 100, '8': 200, '9': 200, 'A': 300}
	arrowElement = map[rune]int{
		'1': elementWater, '2': elementFire, '3': elementWind, '4': elementEarth, '5': elementWater,
		'6': elementFire, '7': elementWind, '8': elementEarth, '9': elementLight, 'A': elementDark,
	}
)

func chainSkill(kind skill.ChainKind, element, cost int) *SkillInfo {
	info := strikeInfo(SkillRule{MinRate: 1, MaxRate: 1}, nil)
	info.Template.Chain, info.Template.Element, info.Template.MPCost = kind, element, cost
	return info
}

func chainFight(info *SkillInfo, mp, hp int) (*TurnProcessor, *Participant) {
	tp, caster, target := skillBattle(info)
	target.MaxHP, target.CurrentHP = math.MaxInt32, math.MaxInt32
	caster.MaxHP, caster.MaxMP, caster.CurrentMP, caster.CurrentHP = 90000, 90000, mp, hp
	return tp, caster
}

func castInTurn(tp *TurnProcessor, caster *Participant) {
	caster.lastTurn = tp.battle.CurrentRound
	cast(tp, caster, "b")
}

func passRound(tp *TurnProcessor, caster *Participant) {
	tp.battle.CurrentRound++
	tp.dropTimedBuffs(caster)
}

func shownSigns(caster *Participant) (mark, state int) {
	for _, held := range caster.timedBuffs {
		if isChainMark(held) {
			mark = held.rule.ID
		}
		if held.rule.ID == chainStateID {
			state++
		}
	}
	return mark, state
}

func TestTheLoopsOfTheReferenceChain(t *testing.T) {
	loops := 0
	for _, line := range strings.Split(referenceLoops, "\n") {
		parts := strings.Split(line, "|")
		mana, life := int(parts[0][0]-'0'), int(parts[3][0]-'0')
		for _, shape := range loopShape.FindAllStringSubmatch(parts[2], -1) {
			loops++
			casts := []rune(shape[1] + strings.Repeat(shape[2], loopCasts))[:loopCasts]
			info := chainSkill(skill.ChainSingle, 0, 0)
			tp, caster := chainFight(info, 30000+mana, 4000+life)
			caster.Chain = ChainRecord{HP: 4000 + life, Kind: skill.ChainSingle}
			for i, level := range casts {
				info.Template.Element, info.Template.MPCost = arrowElement[level], arrowCosts[level]
				if i > 0 && !tp.chains(caster, info.Template) {
					t.Fatalf("%s %s: cast %d does not match, %d waits", line, shape[0], i+1, caster.awaitedElement)
				}
				castInTurn(tp, caster)
				mark, _ := shownSigns(caster)
				if want, sure := shownInCode(parts[1], i); sure && (mark != 0) != want {
					t.Fatalf("%s %s: cast %d shown %v, want %v", line, shape[0], i+1, mark != 0, want)
				}
				passRound(tp, caster)
			}
		}
	}
	if loops != 108 {
		t.Errorf("%d loops read, want 108", loops)
	}
}

func shownInCode(code string, cast int) (shown, sure bool) {
	switch code {
	case "0*":
		return false, true
	case "1*":
		return true, true
	case "10*":
		return cast == 0, true
	default:
		return false, false
	}
}

func TestASkillLightsByItsGroupAndTheManaLeft(t *testing.T) {
	cases := []struct {
		name     string
		kind     skill.ChainKind
		cost, mp int
		want     bool
	}{
		{"single 60 on 2", skill.ChainSingle, 60, 3002, true},
		{"single 60 on 1", skill.ChainSingle, 60, 3001, false},
		{"single 20 on 1", skill.ChainSingle, 20, 3001, true},
		{"group of three 300 on 1", skill.ChainSmallGroup, 300, 3001, true},
		{"group of three 300 on 0", skill.ChainSmallGroup, 300, 3000, false},
		{"group of five 60 on 0", skill.ChainLargeGroup, 60, 3000, true},
		{"group of five 200 on 2", skill.ChainLargeGroup, 200, 3002, true},
		{"group of five 100 on 2", skill.ChainLargeGroup, 100, 3002, false},
		{"group of five 200 on 1", skill.ChainLargeGroup, 200, 3001, false},
	}
	for _, c := range cases {
		tp, caster := chainFight(chainSkill(c.kind, elementWater, c.cost), c.mp, 1000)
		castInTurn(tp, caster)
		mark, state := shownSigns(caster)
		if (mark != 0) != c.want || (state == 1) != c.want || (caster.awaitedElement != 0) != c.want {
			t.Errorf("%s: sign %d, state %d, waits %d, want lit %v", c.name, mark, state, caster.awaitedElement, c.want)
		}
	}
}

func TestTheFollowingElementStandsInTheLife(t *testing.T) {
	want := map[int][4]int{
		elementWater: {elementFire, elementFire, elementFire, elementLight},
		elementFire:  {elementWind, elementWind, elementWind, elementLight},
		elementWind:  {elementEarth, elementEarth, elementEarth, elementLight},
		elementEarth: {elementWater, elementWater, elementWater, elementLight},
		elementLight: {elementDark, elementDark, elementDark, elementDark},
		elementDark:  {elementWind, elementEarth, elementWater, elementFire},
	}
	for element, row := range want {
		for remainder, next := range row {
			tp, caster := chainFight(chainSkill(skill.ChainSingle, element, 60), 3002, 1000+remainder)
			castInTurn(tp, caster)
			if mark, _ := shownSigns(caster); mark != chainMarks[next] || caster.awaitedElement != next {
				t.Errorf("element %d with HP leaving %d: sign %d, waits %d, want %d", element, remainder, mark, caster.awaitedElement, next)
			}
		}
	}
}

func TestAHiddenElementComesFromTheKeptLife(t *testing.T) {
	record := ChainRecord{HP: 1003, Kind: skill.ChainSingle}
	cases := []struct {
		name   string
		kind   skill.ChainKind
		record ChainRecord
		want   int
	}{
		{"same group", skill.ChainSingle, record, elementLight},
		{"another group", skill.ChainSmallGroup, record, 0},
		{"nothing kept", skill.ChainSingle, ChainRecord{}, 0},
	}
	for _, c := range cases {
		tp, caster := chainFight(chainSkill(c.kind, elementWater, 60), 3000, 1000)
		caster.Chain = c.record
		castInTurn(tp, caster)
		if mark, state := shownSigns(caster); caster.awaitedElement != c.want || mark != 0 || state != 0 {
			t.Errorf("%s: waits %d with sign %d, want %d without a sign", c.name, caster.awaitedElement, mark, c.want)
		}
		if caster.Chain != c.record {
			t.Errorf("%s: a hidden cast wrote the record %v", c.name, caster.Chain)
		}
	}
}

func TestAWaitingElementAndItsSignsGoAfterOneRound(t *testing.T) {
	info := chainSkill(skill.ChainSingle, elementWater, 60)
	tp, caster := chainFight(info, 3002, 1000)
	castInTurn(tp, caster)
	fire := &skill.SkillTemplate{Chain: skill.ChainLargeGroup, Element: elementFire}
	passRound(tp, caster)
	if mark, state := shownSigns(caster); !tp.chains(caster, fire) || mark == 0 || state != 1 {
		t.Fatalf("the next round: matches %v, sign %d, state %d", tp.chains(caster, fire), mark, state)
	}
	passRound(tp, caster)
	if mark, state := shownSigns(caster); tp.chains(caster, fire) || mark != 0 || state != 0 {
		t.Errorf("two rounds later: matches %v, sign %d, state %d", tp.chains(caster, fire), mark, state)
	}
	if caster.Chain != (ChainRecord{HP: 1000, Kind: skill.ChainSingle}) {
		t.Errorf("the record is %v, want it kept", caster.Chain)
	}
}

func TestBlowsOfTheMarksmanAreWorthWhatTheReferenceSays(t *testing.T) {
	const tries, extra = 6000, 22
	cases := []struct {
		name     string
		critical int
		bonus    int
		matched  bool
		archer   bool
		want     float64
	}{
		{"plain", 0, 0, false, true, 1},
		{"critical of the archer", 100, 0, false, true, 2.5},
		{"critical of the archer with 22%", 100, extra, false, true, 2.72},
		{"critical of another class", 100, 0, false, false, 2},
		{"matched", 0, extra, true, true, 2.2},
		{"matched and critical", 100, 0, true, true, 7.5},
		{"matched and critical with 22%", 100, extra, true, true, 8.16},
	}
	for _, c := range cases {
		info := chainSkill(skill.ChainSingle, elementFire, 60)
		tp, caster := chainFight(info, 3000, 1000)
		target := tp.battle.GetParticipant("b")
		caster.MagicAttack, target.MagicDefense, target.ResiCritical = 100000, 0, 0
		caster.Critical, caster.CriticalDmg = c.critical, BaseCriticalDamage+c.bonus
		if c.archer {
			caster.CriticalMore = MarksmanCriticalMore
		}
		if c.matched {
			caster.awaitedElement, caster.awaitedUntil = elementFire, tp.battle.CurrentRound
		}
		total := 0.0
		for range tries {
			total += float64(tp.strike(caster, target, info.Template, 1).Damage)
		}
		plain := 100000 * (1 + float64(caster.Level)*0.02)
		if got := total / tries / plain; math.Abs(got/c.want-1) > 0.01 {
			t.Errorf("%s: %.3f times a plain blow, want %.3f", c.name, got, c.want)
		}
	}
}

func TestCriticalResistanceLeavesAMatchedBlowAlone(t *testing.T) {
	info := chainSkill(skill.ChainSingle, elementFire, 60)
	tp, caster := chainFight(info, 3000, 1000)
	target := tp.battle.GetParticipant("b")
	caster.Critical, target.ResiCritical = 100, 100
	caster.awaitedElement, caster.awaitedUntil = elementFire, tp.battle.CurrentRound
	if result := tp.strike(caster, target, info.Template, 1); result.IsCritical {
		t.Error("the blow is critical in spite of the resistance")
	}
	if got := tp.chainedShare(caster, info.Template, false); got != matchedShare {
		t.Errorf("matched share %v, want %v", got, matchedShare)
	}
}

func TestTheElementGoesWithTheNameOfTheSkill(t *testing.T) {
	named, plain := &BattleAction{SkillName: "Phi Vũ"}, &BattleAction{}
	tellElement([]*BattleAction{named, plain}, &skill.SkillTemplate{Element: elementWater})
	if got := named.ToDTO()["sSObj"].(map[string]interface{})[stateElement]; got != elementWater {
		t.Errorf("element %v, want water", got)
	}
	if plain.SourceState != nil {
		t.Error("an action without a skill tells an element")
	}
}
