// The land of a guild: buildings on fixed places, their work in progress, and the store. A Step is the answer of
// the database to one request; everything but the good ones is a refusal and nothing has changed.
package guild

import "time"

const (
	LandMapID       = 49
	BuildingEmpty   = 1
	BuildingSite    = 10
	StorePageSlots  = 30
	StoreFirstSID   = 501
	MaterialGeneral = 2026
	MaterialRare    = 2027
	MaterialSpecial = 2039
)

type Step string

const (
	StepStarted   Step = "started"
	StepCancelled Step = "cancelled"
	StepFinished  Step = "finished"
	StepDone      Step = "done"
	StepMoved     Step = "moved"
	StepJoined    Step = "joined"
	StepFilled    Step = "filled"
	StepDropped   Step = "dropped"
	StepNotLeader Step = "not_leader"
	StepUnknown   Step = "unknown"
	StepTaken     Step = "taken"
	StepPlace     Step = "place"
	StepLimit     Step = "limit"
	StepNeeds     Step = "needs"
	StepMissing   Step = "missing"
	StepOrder     Step = "order"
	StepLevel     Step = "level"
	StepOther     Step = "other"
)

type Building struct {
	ID        int64
	GuildID   int64
	Place     int
	TID       int
	TargetTID *int
	CreatedAt time.Time
	UpdatedAt time.Time
}

func (b Building) IsSite() bool {
	return b.TID == BuildingSite
}

func (b Building) Target() int {
	if b.TargetTID == nil {
		return 0
	}
	return *b.TargetTID
}

type Finished struct {
	Step   Step
	Place  int
	WasTID int
	TID    int
}

type StoreMove struct {
	Step      Step
	FromID    int64
	ToID      int64
	FromCount int
	ToCount   int
}

type StoreDrop struct {
	Step       Step
	SlotIndex  int
	TemplateID int
	StackCount int
}

type Income struct {
	Experience   int64
	Funds        int64
	Contribution int64
	Reason       string
}

type MoneyGift struct {
	Money  int64
	Gold   int64
	Funds  int64
	Points int64
}

type MaterialGift struct {
	ItemID     int64
	ItemCount  int
	TemplateID int
	Count      int
	Points     int64
}
