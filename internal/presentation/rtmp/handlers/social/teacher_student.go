// Teacher and student calls: ask by name, accept, leave, dismiss, report new levels, raise the teacher's rank.
// Both players must be online to make a bond. Answers use the client's numbered texts:
// t names the side the message is for, f the text (1 sent, 2 offline, 3 unknown, 4 level, 5 has a teacher, 6 full).
package social

import (
	"context"
	"errors"
	"strconv"

	"mcgame-server/internal/application/mentor"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	toTeacher = 1
	toStudent = 2

	answerSent       = 1
	answerOffline    = 2
	answerUnknown    = 3
	answerLevel      = 4
	answerHasTeacher = 5
	answerFull       = 6
	answerOwnTeacher = 8

	reportDone       = 1
	reportNoTeacher  = 2
	reportFailed     = 3
	reportNotOnline  = 4
	noteInviteTooOld = "Lời mời đã hết hạn."
)

type CharacterFinder interface {
	FindByID(ctx context.Context, id int64) (*character.Character, error)
	FindByName(ctx context.Context, name string) (*character.Character, error)
}

func (h *Handler) SetMentors(mentors *mentor.Service, characters CharacterFinder) {
	h.mentors = mentors
	h.characters = characters
}

func (h *Handler) push(characterID int64, method string, payload interface{}) bool {
	if h.rtmpServer == nil {
		return false
	}
	conn := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(characterID, 10))
	return conn != nil && conn.SendCallback(method, payload) == nil
}

func (h *Handler) online(characterID int64) bool {
	return h.rtmpServer != nil && h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(characterID, 10)) != nil
}

func (h *Handler) self(ctx *rtmp.RPCContext) (*character.Character, error) {
	characterID, err := parseSessionCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	char, err := h.characters.FindByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	if char == nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	return char, nil
}

func inviteAnswer(err error) (int, bool) {
	switch {
	case err == nil:
		return answerSent, true
	case errors.Is(err, mentor.ErrLevel):
		return answerLevel, true
	case errors.Is(err, mentor.ErrHasTeacher):
		return answerHasTeacher, true
	case errors.Is(err, mentor.ErrFull):
		return answerFull, true
	case errors.Is(err, mentor.ErrOwnTeacher):
		return answerOwnTeacher, true
	}
	return 0, false
}

func (h *Handler) invite(ctx *rtmp.RPCContext, args []interface{}, byTeacher bool) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	name, ok := args[0].(string)
	if !ok || validateName(name) != nil {
		return nil, pkgerrors.ErrInvalidInput
	}
	own, err := h.self(ctx)
	if err != nil {
		return nil, err
	}
	side, method := toStudent, "onFindTeacher"
	if byTeacher {
		side, method = toTeacher, "onFindStudent"
	}
	answer := func(code int) (interface{}, error) {
		return map[string]interface{}{"t": side, "f": code}, nil
	}
	other, err := h.characters.FindByName(ctx.Context, name)
	if err != nil || other == nil {
		return answer(answerUnknown)
	}
	if !h.online(other.ID) {
		return answer(answerOffline)
	}
	teacher, student := other, own
	if byTeacher {
		teacher, student = own, other
	}
	err = h.mentors.Invite(ctx.Context, teacher, student, byTeacher)
	code, known := inviteAnswer(err)
	if !known {
		return nil, err
	}
	if err == nil {
		h.push(other.ID, method, map[string]interface{}{"t": toTeacher + toStudent - side, "i": own.ID, "n": own.Name})
	}
	return answer(code)
}

func (h *Handler) FindTeacher(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.invite(ctx, args, false)
}

func (h *Handler) FindStudent(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.invite(ctx, args, true)
}

func (h *Handler) accept(ctx *rtmp.RPCContext, args []interface{}, inviterIsTeacher bool) (interface{}, error) {
	characterID, err := parseSessionCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	inviterID, err := idArg(args)
	if err != nil {
		return nil, err
	}
	teacher, student, err := h.mentors.Accept(ctx.Context, characterID, inviterID, inviterIsTeacher)
	if errors.Is(err, mentor.ErrNoInvite) {
		return nil, ctx.Connection.SendCallback("onSystemMidMsgOrNote", noteInviteTooOld)
	}
	if err != nil {
		return nil, err
	}
	h.push(teacher.ID, "onMakeTS", map[string]interface{}{"t": toTeacher, "i": student.ID, "n": student.Name, "l": student.Level})
	h.push(student.ID, "onMakeTS", map[string]interface{}{"t": toStudent, "i": teacher.ID, "n": teacher.Name, "l": student.Level})
	return nil, nil
}

func (h *Handler) AcceptTeacher(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.accept(ctx, args, true)
}

func (h *Handler) AcceptStudent(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.accept(ctx, args, false)
}
