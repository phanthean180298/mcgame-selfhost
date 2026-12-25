// Turns the errors of the game handlers into the codes of this protocol. Handlers report a failure
// as an error, as a response object or as a map with success=false; all three end here.
package play

import (
	"errors"

	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

var codes = []struct {
	cause error
	code  ErrorCode
}{
	{pkgerrors.ErrInvalidCredentials, CodeBadCredentials},
	{pkgerrors.ErrAccountNotFound, CodeBadCredentials},
	{pkgerrors.ErrAccountBanned, CodeLocked},
	{pkgerrors.ErrAddressBlocked, CodeLocked},
	{pkgerrors.ErrTooManyAttempts, CodeLocked},
	{pkgerrors.ErrPlayTimeOver, CodePlayTimeOver},
	{pkgerrors.ErrIdentityRequired, CodeNoIdentity},
	{pkgerrors.ErrServerMaintenance, CodeUnavailable},
	{pkgerrors.ErrRateLimited, CodeTooFast},
	{pkgerrors.ErrMethodNotFound, CodeSwitchedOff},
	{pkgerrors.ErrInBattle, CodeInBattle},
	{pkgerrors.ErrCannotEquip, CodeNotUsable},
	{pkgerrors.ErrInsufficientLevel, CodeNotUsable},
	{pkgerrors.ErrItemBroken, CodeNotUsable},
	{pkgerrors.ErrInvalidTeleport, CodeTooFar},
	{pkgerrors.ErrAlreadyExists, CodeNameTaken},
	{pkgerrors.ErrInvalidInput, CodeBadRequest},
	{pkgerrors.ErrInvalidArgs, CodeBadRequest},
	{pkgerrors.ErrNotFound, CodeNotFound},
	{pkgerrors.ErrCharacterNotFound, CodeNotFound},
	{pkgerrors.ErrCharacterNotOwned, CodeNotFound},
}

func codeOf(result any, err error) ErrorCode {
	if err != nil {
		for _, known := range codes {
			if errors.Is(err, known.cause) {
				return known.code
			}
		}
		return CodeInternal
	}
	switch r := result.(type) {
	case *rtmp.RPCResponse:
		if r != nil && !r.Success {
			return responseCode(r.Error)
		}
	case map[string]any:
		if ok, present := r["success"].(bool); present && !ok {
			if text(r["error"]) == "Cannot move while in battle" {
				return CodeInBattle
			}
			if text(r["error"]) == "Battle is not active" {
				return CodeNotInBattle
			}
			return CodeFollowsLeader
		}
	}
	return ""
}

func responseCode(e *rtmp.RPCError) ErrorCode {
	if e == nil {
		return CodeInternal
	}
	switch e.Code {
	case 400:
		return CodeBadRequest
	case 403:
		return CodeCharacterLimit
	case 409:
		return CodeNameTaken
	case 404:
		return CodeNotFound
	case 429:
		return CodeTooFast
	default:
		return CodeInternal
	}
}
