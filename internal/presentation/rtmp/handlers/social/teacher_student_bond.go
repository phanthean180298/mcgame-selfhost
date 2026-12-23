// Calls inside an existing teacher and student bond: list, report, leave, dismiss, raise the rank.
package social

import (
	"errors"
	"strconv"

	"mcgame-server/internal/application/mentor"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

func idArg(args []interface{}) (int64, error) {
	if len(args) < 1 {
		return 0, pkgerrors.ErrInvalidArgs
	}
	switch value := args[0].(type) {
	case float64:
		return int64(value), nil
	case int:
		return int64(value), nil
	case int64:
		return value, nil
	case string:
		id, err := strconv.ParseInt(value, 10, 64)
		if err != nil {
			return 0, pkgerrors.ErrInvalidInput
		}
		return id, nil
	}
	return 0, pkgerrors.ErrInvalidInput
}

func (h *Handler) InitTS(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	char, err := h.self(ctx)
	if err != nil {
		return nil, err
	}
	record, err := h.mentors.Get(ctx.Context, char)
	if err != nil {
		return nil, err
	}
	students := make(map[string]interface{}, len(record.Students))
	for id, student := range record.Students {
		students[strconv.FormatInt(id, 10)] = map[string]interface{}{
			"id": id, "name": student.Name, "ll": student.LastReport(), "honor": student.Points,
		}
	}
	return nil, ctx.Connection.SendCallback("onInitTS", students)
}

func (h *Handler) ReportTS(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	char, err := h.self(ctx)
	if err != nil {
		return nil, err
	}
	refuse := func(code int) (interface{}, error) {
		return map[string]interface{}{"t": toStudent, "f": code}, nil
	}
	before, err := h.mentors.Get(ctx.Context, char)
	if err != nil {
		return nil, err
	}
	if before.TeacherID > 0 && !h.online(before.TeacherID) {
		return refuse(reportNotOnline)
	}
	own, theirs, err := h.mentors.Report(ctx.Context, char)
	switch {
	case errors.Is(err, mentor.ErrNoTeacher):
		return refuse(reportNoTeacher)
	case errors.Is(err, mentor.ErrNothingToTell):
		return refuse(reportFailed)
	case err != nil:
		return nil, err
	}
	h.push(own.TeacherID, "onReportTS", map[string]interface{}{
		"t": toTeacher, "i": char.ID, "n": char.Name, "tp": theirs.Points, "ll": theirs.Students[char.ID].LastReport(),
	})
	return map[string]interface{}{"t": toStudent, "f": reportDone, "ll": own.LastReport()}, nil
}

func (h *Handler) DelST(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	studentID, err := idArg(args)
	if err != nil {
		return nil, err
	}
	char, err := h.self(ctx)
	if err != nil {
		return nil, err
	}
	student, err := h.mentors.DismissStudent(ctx.Context, char, studentID)
	if err != nil {
		return nil, err
	}
	h.push(studentID, "onDelST", map[string]interface{}{"t": toStudent, "i": char.ID, "n": char.Name})
	return nil, ctx.Connection.SendCallback("onDelST", map[string]interface{}{"t": toTeacher, "i": studentID, "n": student.Name})
}

func (h *Handler) DelTeacher(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	char, err := h.self(ctx)
	if err != nil {
		return nil, err
	}
	before, err := h.mentors.LeaveTeacher(ctx.Context, char)
	if err != nil {
		return nil, err
	}
	h.push(before.TeacherID, "onDelST", map[string]interface{}{"t": toTeacher, "i": char.ID, "n": char.Name})
	return nil, ctx.Connection.SendCallback("onDelST", map[string]interface{}{"t": toStudent, "i": before.TeacherID, "n": before.TeacherName})
}

func (h *Handler) UpTeacher(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	char, err := h.self(ctx)
	if err != nil {
		return nil, err
	}
	record, err := h.mentors.RaiseRank(ctx.Context, char)
	if errors.Is(err, mentor.ErrNotEnoughPoints) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onUPP", map[string]interface{}{"tl": record.Rank, "tp": record.Points})
}
