// What a donation to the guild may be. Amounts come from the client, so a negative one would add money to the giver.
package guild

import (
	"math"

	pkgerrors "mcgame-server/pkg/errors"
)

const (
	guildFundsPerGold = 2000
	fundsPerDonatePt  = 8
)

type donation struct {
	silver int64
	gold   int64
}

func donationOf(request map[string]interface{}) (donation, error) {
	silver, silverErr := amountOf(request["s"])
	gold, goldErr := amountOf(request["g"])
	if silverErr != nil || goldErr != nil || silver+gold == 0 {
		return donation{}, pkgerrors.ErrInvalidInput
	}
	return donation{silver: silver, gold: gold}, nil
}

func amountOf(value interface{}) (int64, error) {
	if value == nil || value == "" {
		return 0, nil
	}
	if number, ok := value.(float64); ok && (number != math.Trunc(number) || math.Abs(number) > math.MaxInt32) {
		return 0, pkgerrors.ErrInvalidInput
	}
	amount, err := parseInt64Arg(value)
	if err != nil || amount < 0 || amount > math.MaxInt32 {
		return 0, pkgerrors.ErrInvalidInput
	}
	return amount, nil
}

func (d donation) guildFunds() int64 {
	return d.silver + d.gold*guildFundsPerGold
}

func (d donation) points() int64 {
	return d.guildFunds() / fundsPerDonatePt
}
