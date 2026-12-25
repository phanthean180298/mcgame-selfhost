// Open-sourced by BaoLT

// Live quiz panel (activity 16). Points pay experience to every signed-up player at the end, also to the
// ones who went offline.
package activity

import (
	"context"
	"strconv"
	"time"

	"mcgame-server/internal/application/quizshow"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const quizPointExp = 0.02

func (h *Handler) StartQuiz(ctx context.Context) {
	h.quiz = quizshow.NewShow(h, h.quizQuestions, h.logger)
	go h.quiz.Run(ctx)
}

func (h *Handler) registerQuiz(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"subQuestionApply": h.joinQuiz,
		"subAnswer":        h.answerQuiz,
		"dropQuestion":     h.leaveQuiz,
		"useXLY":           h.copyQuiz,
		"useFDJ":           h.lensQuiz,
		"useXYX":           h.starQuiz,
	} {
		dispatcher.Register(method, h.fairHandler(method, func(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
			if h.quiz == nil {
				return nil, pkgerrors.ErrSystemError
			}
			return play(ctx, character, args)
		}))
	}
}

func (h *Handler) quizQuestions() []quizshow.Question {
	ids := h.gameData.AnswerIDs()
	questions := make([]quizshow.Question, 0, len(ids))
	for _, id := range ids {
		row := h.gameData.GetAnswer(id)
		if row == nil || len(row.R) != 1 {
			continue
		}
		questions = append(questions, quizshow.Question{ID: id, Right: row.R, Choices: quizshow.ChoicesOf(row.A, row.B, row.C, row.D)})
	}
	return questions
}

func (h *Handler) SignUp(open bool) {
	if h.rtmpServer != nil {
		h.rtmpServer.BroadcastToAll("onStartQuestion", open)
	}
}

func (h *Handler) tellQuiz(characterID int64, method string, payload interface{}) {
	if connection := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(characterID, 10)); connection != nil {
		_ = connection.SendCallback(method, payload)
	}
}

func (h *Handler) Ask(ids []int64, number, questionID int) {
	for _, id := range ids {
		h.tellQuiz(id, "onShowQuestion", map[string]interface{}{"qnum": number, "qid": questionID})
	}
}

func (h *Handler) Rank(rows []quizshow.Row, places map[int64]int) {
	top := quizshow.Top(rows)
	for _, row := range rows {
		rank := make([]interface{}, len(top))
		for i, other := range top {
			rank[i] = map[string]interface{}{"cid": strconv.FormatInt(other.ID, 10), "cName": other.Name, "cl": other.Class, "pnt": other.Points}
		}
		h.tellQuiz(row.ID, "onQuestionRank", map[string]interface{}{
			"rank": rank,
			"self": map[string]interface{}{"order": strconv.Itoa(places[row.ID]), "pnt": row.Points},
		})
	}
}

func (h *Handler) Finish(rows []quizshow.Row) {
	for i, row := range rows {
		h.tally.Count(row.ID, "quiz", 0, 1)
		if i == 0 && row.Points > 0 {
			h.tally.Count(row.ID, "quiz_first", 0, 1)
		}
		h.tellQuiz(row.ID, "onQuestionFinish", nil)
		connection := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(row.ID, 10))
		h.giveMazeExp(&rtmp.RPCContext{Context: context.Background(), Connection: connection}, row.ID, quizPointExp*float64(row.Points))
	}
}

func (h *Handler) joinQuiz(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	wait, already, ok := h.quiz.Join(quizshow.Row{ID: character.ID, Name: character.Name, Class: character.ClassID})
	if !ok {
		_ = ctx.Connection.SendCallback("onSystemSay", eventplan.Fill(eventplan.Quiz, quizshow.HoursText))
	}
	return map[string]interface{}{
		"f": ok, "apply": already, "qnum": quizshow.Questions, "sec": int(wait / time.Second),
		"rtime": quizshow.ReadTime.Milliseconds(), "wtime": quizshow.WriteTime.Milliseconds(),
	}, nil
}

func (h *Handler) answerQuiz(_ *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	if len(args) == 0 {
		return nil, pkgerrors.ErrInvalidInput
	}
	answer, _ := args[0].(string)
	return h.quiz.Answer(character.ID, answer), nil
}

func (h *Handler) leaveQuiz(_ *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	h.quiz.Leave(character.ID)
	return nil, nil
}

func (h *Handler) copyQuiz(_ *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	answer, result, used, ok := h.quiz.Copy(character.ID, int64(numbers[0]))
	return map[string]interface{}{"f": ok, "a": answer, "aR": result, "num": used}, nil
}

func (h *Handler) lensQuiz(_ *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	wrong, used, ok := h.quiz.RemoveWrong(character.ID)
	return map[string]interface{}{"f": ok, "d": wrong, "num": used}, nil
}

func (h *Handler) starQuiz(_ *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	used, ok := h.quiz.Double(character.ID)
	return map[string]interface{}{"f": ok, "num": used}, nil
}
