// Passive skills whose buff row is empty. The numbers are those of the skill and buff descriptions, one per level.
// Levels 6 to 10 of the Ranger and Knight skills also promise "a certain amount" of HP without a number, so no HP is given.
// The HP of the Evil Shield of the Musician is missing for the same reason.
package skill

const (
	propHP           = 1
	propAttack       = 4
	propMagicAttack  = 5
	propDefence      = 6
	propMagicDefence = 7
	propHit          = 8
	propDodge        = 9
	propSpeed        = 11
	propCutHurt      = 15
	propCutMagicHurt = 16
	propDebuffResist = 58
)

type passiveReach int

const (
	reachOwner passiveReach = iota
	reachBoth
	reachPet
)

type textLine struct {
	prop   int
	flat   bool
	reach  passiveReach
	levels []float64
}

var petBondLevels = []float64{5, 7, 9, 13, 17, 21, 25, 30, 35, 40}

var textPassives = map[string][]textLine{
	"SKILL111011": {
		{prop: propDefence, levels: []float64{5, 10, 15, 20, 25, 30, 35, 40, 45, 50}},
		{prop: propHP, flat: true, levels: []float64{0, 0, 0, 0, 0, 9000, 11000, 14000, 17000, 20000}},
	},
	"SKILL113081": {
		{prop: propCutHurt, levels: []float64{1, 2, 3, 4, 5, 6, 7, 8, 9, 10}},
		{prop: propCutMagicHurt, levels: []float64{1, 2, 3, 4, 5, 6, 7, 8, 9, 10}},
		{prop: propDebuffResist, levels: []float64{1, 4, 6, 8, 10, 12, 14, 16, 18, 20}},
	},
	"SKILL115011": {
		{prop: propDodge, levels: []float64{0, 0, 0, 0, 0, 14, 17, 21, 25, 29}},
		{prop: propHit, levels: []float64{0, 0, 0, 0, 0, 8, 10, 12, 15, 18}},
	},
	"SKILL115041": {
		{prop: propAttack, reach: reachBoth, levels: petBondLevels},
		{prop: propMagicAttack, reach: reachBoth, levels: petBondLevels},
		{prop: propSpeed, reach: reachBoth, levels: petBondLevels},
	},
	"SKILL115081": {
		{prop: propDebuffResist, reach: reachPet, levels: []float64{5, 10, 15, 20, 25, 30, 35, 40, 45, 50}},
	},
	"SKILL116011": {
		{prop: propAttack, levels: []float64{0, 0, 0, 0, 0, 14, 17, 21, 25, 29}},
		{prop: propHit, levels: []float64{0, 0, 0, 0, 0, 6, 8, 10, 12, 15}},
	},
	"SKILL466901": {
		{prop: propDefence, levels: []float64{30}},
		{prop: propMagicDefence, levels: []float64{30}},
	},
	"SKILL508501": {
		{prop: propDebuffResist, levels: []float64{5, 7, 10}},
	},
}
