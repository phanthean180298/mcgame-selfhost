// The second slice of the browser protocol: own stats, chat, battle and the bag. Monsters, skills
// and items are named by number only; their names and pictures live in the client's content pack.
package play

const (
	ScopeMap   = "map"
	ScopeWorld = "world"

	ActionAttack = "attack"
	ActionSkill  = "skill"
	ActionItem   = "item"
	ActionDefend = "defend"
	ActionEscape = "escape"

	SideAlly  = "ally"
	SideEnemy = "enemy"

	FighterPlayer  = "player"
	FighterMonster = "monster"
	FighterPet     = "pet"

	StepAttack   = "attack"
	StepSkill    = "skill"
	StepHeal     = "heal"
	StepItem     = "item"
	StepDefend   = "defend"
	StepEscape   = "escape"
	StepDefeated = "defeated"
	StepEffect   = "effect"

	OutcomeWon     = "won"
	OutcomeLost    = "lost"
	OutcomeEscaped = "escaped"

	TargetEnemy      = "enemy"
	TargetAllEnemies = "all_enemies"
	TargetAlly       = "ally"
	TargetAllAllies  = "all_allies"
	TargetSelf       = "self"
	TargetOther      = "other"

	ItemConsumable = "consumable"
	ItemEquipment  = "equipment"
	ItemMaterial   = "material"
	ItemQuest      = "quest"

	PlaceBag   = "bag"
	PlaceWorn  = "worn"
	PlaceQuest = "quest"
	PlacePet   = "pet"
)

type choice struct {
	name   string
	values []string
}

var choices = []choice{
	{"Body", []string{BodyMale, BodyFemale}},
	{"EndReason", EndReasons},
	{"ChatScope", []string{ScopeMap, ScopeWorld}},
	{"BattleAction", []string{ActionAttack, ActionSkill, ActionItem, ActionDefend, ActionEscape}},
	{"Side", []string{SideAlly, SideEnemy}},
	{"FighterKind", []string{FighterPlayer, FighterMonster, FighterPet}},
	{"StepKind", []string{StepAttack, StepSkill, StepHeal, StepItem, StepDefend, StepEscape, StepDefeated, StepEffect}},
	{"Outcome", []string{OutcomeWon, OutcomeLost, OutcomeEscaped}},
	{"SkillTarget", []string{TargetEnemy, TargetAllEnemies, TargetAlly, TargetAllAllies, TargetSelf, TargetOther}},
	{"ItemKind", []string{ItemConsumable, ItemEquipment, ItemMaterial, ItemQuest}},
	{"ItemPlace", []string{PlaceBag, PlaceWorn, PlaceQuest, PlacePet}},
}

type SelfState struct {
	Level        int   `json:"level"`
	Exp          int64 `json:"exp"`
	ExpToNext    int64 `json:"expToNext"`
	HP           int   `json:"hp"`
	HPMax        int   `json:"hpMax"`
	MP           int   `json:"mp"`
	MPMax        int   `json:"mpMax"`
	Attack       int   `json:"attack"`
	Defense      int   `json:"defense"`
	MagicAttack  int   `json:"magicAttack"`
	MagicDefense int   `json:"magicDefense"`
	Money        int64 `json:"money"`
	MoneyBound   int64 `json:"moneyBound"`
	Gold         int64 `json:"gold"`
	GoldBound    int64 `json:"goldBound"`
}

type SayRequest struct {
	Scope string `json:"scope" ts:"ChatScope"`
	Text  string `json:"text"`
}

type ChatMessage struct {
	Scope   string `json:"scope" ts:"ChatScope"`
	ActorID string `json:"actorId"`
	Name    string `json:"name"`
	Text    string `json:"text"`
}

type Skill struct {
	ID     int    `json:"id"`
	Level  int    `json:"level"`
	MPCost int    `json:"mpCost"`
	Target string `json:"target" ts:"SkillTarget"`
}

type SkillList struct {
	Skills []Skill `json:"skills"`
}

type BattleActRequest struct {
	Action  string `json:"action" ts:"BattleAction"`
	Target  int    `json:"target"`
	SkillID int    `json:"skillId"`
	ItemID  string `json:"itemId"`
}

type Fighter struct {
	Place     int    `json:"place"`
	Side      string `json:"side" ts:"Side"`
	Kind      string `json:"kind" ts:"FighterKind"`
	ActorID   string `json:"actorId"`
	OwnerID   string `json:"ownerId"`
	MonsterID int    `json:"monsterId"`
	Name      string `json:"name"`
	Boss      bool   `json:"boss"`
	Level     int    `json:"level"`
	HP        int    `json:"hp"`
	HPMax     int    `json:"hpMax"`
	MP        int    `json:"mp"`
	MPMax     int    `json:"mpMax"`
}

type Step struct {
	Kind     string `json:"kind" ts:"StepKind"`
	Place    int    `json:"place"`
	Target   int    `json:"target"`
	SkillID  int    `json:"skillId"`
	Amount   int    `json:"amount"`
	Critical bool   `json:"critical"`
	Missed   bool   `json:"missed"`
	Blocked  bool   `json:"blocked"`
	TargetHP int    `json:"targetHp"`
}

type BattleStarted struct {
	Resumed     bool      `json:"resumed"`
	Round       int       `json:"round"`
	OwnPlace    int       `json:"ownPlace"`
	TurnSeconds int       `json:"turnSeconds"`
	Fighters    []Fighter `json:"fighters"`
}

type BattleRound struct {
	Round    int       `json:"round"`
	Steps    []Step    `json:"steps"`
	Fighters []Fighter `json:"fighters"`
	Ended    bool      `json:"ended"`
	Outcome  string    `json:"outcome" ts:"Outcome | \"\""`
}

type Loot struct {
	ItemID  int    `json:"itemId"`
	Kind    string `json:"kind" ts:"ItemKind"`
	Count   int    `json:"count"`
	Quality int    `json:"quality"`
}

type BattleRewards struct {
	Exp       int64  `json:"exp"`
	Money     int64  `json:"money"`
	LeveledUp bool   `json:"leveledUp"`
	Items     []Loot `json:"items"`
}

type BagItem struct {
	ID      string `json:"id"`
	ItemID  int    `json:"itemId"`
	Kind    string `json:"kind" ts:"ItemKind"`
	Place   string `json:"place" ts:"ItemPlace"`
	Slot    int    `json:"slot"`
	Count   int    `json:"count"`
	Quality int    `json:"quality"`
	Bound   bool   `json:"bound"`

	UsableInBattle bool `json:"usableInBattle"`
	HealsHP        int  `json:"healsHp"`
	HealsMP        int  `json:"healsMp"`
}

type Bag struct {
	Items []BagItem `json:"items"`
}

type BagItemRequest struct {
	ID string `json:"id"`
}
