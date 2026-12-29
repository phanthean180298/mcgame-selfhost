// The features that can be raised by themselves, each with the call a single press sends and the price of that call.
// target and extra are the numbers that single press sends. The medal takes the big press only where it cannot go past
// the next level, so nothing is lost at the top. Contract stones and feathers are paid from the purse the player chose
// (gold, or bound gold); everything else takes gold only.
package autorise

import (
	"context"
	"errors"
	"fmt"

	appautorise "mcgame-server/internal/application/autorise"
	"mcgame-server/internal/application/statfeature"
	domainrise "mcgame-server/internal/domain/autorise"
	"mcgame-server/internal/domain/character"
	domainwsp "mcgame-server/internal/domain/warsprite"
)

const (
	payByGold     = 1
	fairyByGold   = 1
	medalSmall    = 50
	medalLarge    = 500
	contractMost  = 50
	contractKinds = 4
	purseOfGold   = 4
)

type Characters interface {
	GetByID(ctx context.Context, id int64) (*character.Character, error)
}

type Bag interface {
	CountCarriedItemsByTemplateID(ctx context.Context, charID int64, templateID int) (int, error)
}

type Contracts interface {
	Contract(ctx context.Context, charID int64, kind int) (statfeature.ContractStep, error)
}

type Awakening interface {
	AutoRise(ctx context.Context, charID int64) (domainrise.View, error)
}

type Placed interface {
	AutoRise(ctx context.Context, charID int64, place int) (domainrise.View, error)
}

type Fairies interface {
	AutoRise(ctx context.Context, charID, fairyID int64) (domainrise.View, error)
}

type Spirits interface {
	AutoRise(ctx context.Context, charID int64, kind, index int) (domainrise.View, error)
}

type Medals interface {
	AutoRise(ctx context.Context, charID int64) (domainrise.View, int, error)
}

type Pets interface {
	AutoRiseGuard(ctx context.Context, charID int64, sid int) (domainrise.View, error)
	AutoRiseFeather(ctx context.Context, charID, petID int64) (domainrise.View, error)
}

type Hearts interface {
	AutoRiseVessel(ctx context.Context, charID int64, box int) (domainrise.View, error)
	AutoRiseFusion(ctx context.Context, charID int64, heartID, count int) (domainrise.View, error)
}

type Sources struct {
	Characters Characters
	Bag        Bag
	Contracts  Contracts
	Awakening  Awakening
	Circles    Placed
	Seals      Placed
	Talents    Placed
	Fairies    Fairies
	Spirits    Spirits
	Medals     Medals
	Pets       Pets
	Hearts     Hearts
}

type order struct {
	charID, target, extra, left int64
}

type lookFunc func(ctx context.Context, o order) (appautorise.Step, error)

func stepOf(view domainrise.View, err error, call string, args ...interface{}) (appautorise.Step, error) {
	return appautorise.Step{View: view, Call: call, Args: args}, err
}

func number(value int64) interface{} { return float64(value) }

func features(s Sources) map[string]lookFunc {
	return map[string]lookFunc{
		"awaken": func(ctx context.Context, o order) (appautorise.Step, error) {
			view, err := s.Awakening.AutoRise(ctx, o.charID)
			return stepOf(view, err, "awakening", true)
		},
		"contract": s.contract,
		"feather":  s.feather,
		"prayer": func(ctx context.Context, o order) (appautorise.Step, error) {
			view, err := s.Circles.AutoRise(ctx, o.charID, int(o.target))
			return stepOf(view, err, "addPracticeExp", number(o.target), true)
		},
		"seal": func(ctx context.Context, o order) (appautorise.Step, error) {
			view, err := s.Seals.AutoRise(ctx, o.charID, int(o.target))
			return stepOf(view, err, "stoneSealSuccinct", number(o.target), number(payByGold))
		},
		"talent": func(ctx context.Context, o order) (appautorise.Step, error) {
			view, err := s.Talents.AutoRise(ctx, o.charID, int(o.target))
			return stepOf(view, err, "upTalentSlotLv", number(o.target), true)
		},
		"fairy": func(ctx context.Context, o order) (appautorise.Step, error) {
			view, err := s.Fairies.AutoRise(ctx, o.charID, o.target)
			return stepOf(view, err, "fairyGrowUp", number(o.target), number(fairyByGold))
		},
		"spirit": s.spirit(domainwsp.KindWarSprite, "addWarSpriteGold"),
		"soul":   s.spirit(domainwsp.KindBattleSprite, "addBattleSpriteGold"),
		"medal":  s.medal,
		"guard": func(ctx context.Context, o order) (appautorise.Step, error) {
			view, err := s.Pets.AutoRiseGuard(ctx, o.charID, int(o.target))
			return stepOf(view, err, "upGuardSid", number(o.target), number(payByGold))
		},
		"vessel": func(ctx context.Context, o order) (appautorise.Step, error) {
			view, err := s.Hearts.AutoRiseVessel(ctx, o.charID, int(o.target))
			return stepOf(view, err, "upgradeMonsterHeartBox", number(o.target))
		},
		"heart": func(ctx context.Context, o order) (appautorise.Step, error) {
			view, err := s.Hearts.AutoRiseFusion(ctx, o.charID, int(o.target), int(o.extra))
			return stepOf(view, err, "upgradeMonsterHeartItem", false, number(o.target), number(o.extra), true, true)
		},
	}
}

func (s Sources) spirit(kind int, call string) lookFunc {
	return func(ctx context.Context, o order) (appautorise.Step, error) {
		view, err := s.Spirits.AutoRise(ctx, o.charID, kind, int(o.target))
		return stepOf(view, err, call, number(o.target))
	}
}

func (s Sources) medal(ctx context.Context, o order) (appautorise.Step, error) {
	view, missing, err := s.Medals.AutoRise(ctx, o.charID)
	if err != nil {
		return appautorise.Step{}, err
	}
	char, err := s.Characters.GetByID(ctx, o.charID)
	if err != nil {
		return appautorise.Step{}, err
	}
	pick := int64(0)
	view.Price, view.Purse = medalSmall, char.Gold
	if missing >= medalLarge && o.left >= medalLarge && char.Gold >= medalLarge {
		pick, view.Price = 1, medalLarge
	}
	return stepOf(view, nil, "levelUpEMedalByGold", number(o.charID), number(pick))
}

func (s Sources) chosenPurse(ctx context.Context, charID int64) (int64, error) {
	char, err := s.Characters.GetByID(ctx, charID)
	if err != nil {
		return 0, err
	}
	if char.SelectedGoldType == purseOfGold {
		return char.Gold, nil
	}
	return char.GoldBind, nil
}

func (s Sources) feather(ctx context.Context, o order) (appautorise.Step, error) {
	view, err := s.Pets.AutoRiseFeather(ctx, o.charID, o.target)
	if err != nil {
		return appautorise.Step{}, err
	}
	view.Purse, err = s.chosenPurse(ctx, o.charID)
	return stepOf(view, err, "toPetFeatherNextStep", number(o.target))
}

func (s Sources) contract(ctx context.Context, o order) (appautorise.Step, error) {
	if o.target < 1 || o.target > contractKinds {
		return appautorise.Step{}, statfeature.ErrGrowthUnknown
	}
	now, err := s.Contracts.Contract(ctx, o.charID, int(o.target))
	view := domainrise.View{Level: now.Level, Most: contractMost, Mark: fmt.Sprint(now.Level, now.Exp)}
	if errors.Is(err, statfeature.ErrGrowthDone) {
		view.Most = now.Level
		return stepOf(view, nil, "")
	}
	if err != nil {
		return appautorise.Step{}, err
	}
	carried, err := s.Bag.CountCarriedItemsByTemplateID(ctx, o.charID, statfeature.ContractStoneID)
	if err != nil {
		return appautorise.Step{}, err
	}
	view.Price = int64(max(now.Stones-carried, 0)) * statfeature.ContractStoneGold
	view.Purse, err = s.chosenPurse(ctx, o.charID)
	return stepOf(view, err, "contractPet", number(o.target), true)
}
