// Raising a feature by itself within a sum of gold.
//
//	autoRiseLook(kind, target, extra)               -> {ok, level, most, price, purse, words}
//	autoRiseStart(kind, target, extra, gold, stop)  -> report
//	autoRiseNext()                                  -> report
//	autoRiseStop()                                  -> report
//
// report = {ok, spent, left, start, level, tries, reason, words, news}. A reason that is not empty ends the run. news
// holds what the answers of the single calls said, the later over the earlier.
// The sum and what is spent stay on the server. The client asks for one part after the other, so a run stops when the
// player presses stop, closes the window or loses the connection, and other calls get their turn in between. One
// character has one run, tied to the connection that started it. A run nobody asked for in two minutes is over.
package autorise

import (
	"errors"
	"math"
	"strconv"
	"sync"
	"time"

	appautorise "mcgame-server/internal/application/autorise"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	partTime  = 250 * time.Millisecond
	partTries = 25
	idleTime  = 2 * time.Minute
	mostID    = 1 << 53
)

type caller interface {
	Nested(outer *rtmp.RPCContext, method string, args []interface{}) (interface{}, error)
}

type going struct {
	run   *appautorise.Run
	look  lookFunc
	order order
	kind  string
	conn  uint32
	asked time.Time
}

type Handler struct {
	sources Sources
	looks   map[string]lookFunc
	calls   caller
	logger  *zap.Logger
	mu      sync.Mutex
	runs    map[int64]*going
}

func NewHandler(sources Sources, logger *zap.Logger) *Handler {
	return &Handler{sources: sources, looks: features(sources), logger: logger, runs: map[int64]*going{}}
}

func (h *Handler) RegisterHandlers(d *rtmp.RPCDispatcher) {
	h.calls = d
	d.Register("autoRiseLook", h.Look)
	d.Register("autoRiseStart", h.Start)
	d.Register("autoRiseNext", h.Next)
	d.Register("autoRiseStop", h.Stop)
}

func whole(args []interface{}, index int, least, most float64) (int64, bool) {
	if index >= len(args) {
		return 0, false
	}
	value, ok := args[index].(float64)
	if !ok || math.IsNaN(value) || value != math.Trunc(value) || value < least || value > most {
		return 0, false
	}
	return int64(value), true
}

func (h *Handler) read(ctx *rtmp.RPCContext, args []interface{}) (string, lookFunc, order, error) {
	charID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil || len(args) < 3 {
		return "", nil, order{}, pkgerrors.ErrInvalidArgs
	}
	kind, _ := args[0].(string)
	look, known := h.looks[kind]
	target, okTarget := whole(args, 1, 0, mostID)
	extra, okExtra := whole(args, 2, 0, mostID)
	if !known || !okTarget || !okExtra {
		return "", nil, order{}, pkgerrors.ErrInvalidArgs
	}
	return kind, look, order{charID: charID, target: target, extra: extra}, nil
}

func (h *Handler) Look(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	_, look, o, err := h.read(ctx, args)
	if err != nil {
		return nil, err
	}
	step, err := look(ctx.Context, o)
	return map[string]interface{}{
		"ok": err == nil, "level": step.Level, "most": step.Most, "price": float64(step.Price), "purse": float64(step.Purse), "words": wordsOf(err),
	}, nil
}

func (h *Handler) Start(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	kind, look, o, err := h.read(ctx, args)
	if err != nil {
		return nil, err
	}
	gold, okGold := whole(args, 3, 1, appautorise.MostGold)
	stop, okStop := whole(args, 4, 0, math.MaxInt32)
	if !okGold || !okStop {
		return refusal("Số vàng nhập không hợp lệ."), nil
	}
	o.left = gold
	first, err := look(ctx.Context, o)
	if err != nil {
		return refusal(wordsOf(err)), nil
	}
	run, err := appautorise.New(gold, int(stop), first)
	if err != nil {
		return nil, err
	}
	now := &going{run: run, look: look, order: o, kind: kind, conn: ctx.ConnID, asked: time.Now()}
	h.keep(o.charID, now)
	h.logger.Info("auto rise started", zap.Int64("character_id", o.charID), zap.String("kind", kind),
		zap.Int64("target", o.target), zap.Int64("gold", gold), zap.Int64("stop", stop), zap.Int("level", first.Level))
	return h.advance(ctx, now), nil
}

func (h *Handler) Next(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	now := h.mine(ctx)
	if now == nil {
		return refusal("Lượt thăng tự động đã kết thúc."), nil
	}
	return h.advance(ctx, now), nil
}

func (h *Handler) Stop(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	now := h.mine(ctx)
	if now == nil {
		return refusal(""), nil
	}
	now.run.Reason = appautorise.Stopped
	h.finish(now)
	return report(now.run, nil), nil
}

func (h *Handler) keep(charID int64, now *going) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for id, one := range h.runs {
		if time.Since(one.asked) > idleTime {
			delete(h.runs, id)
		}
	}
	h.runs[charID] = now
}

func (h *Handler) mine(ctx *rtmp.RPCContext) *going {
	charID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	now := h.runs[charID]
	if now == nil || now.conn != ctx.ConnID || time.Since(now.asked) > idleTime {
		return nil
	}
	now.asked = time.Now()
	return now
}

func (h *Handler) finish(now *going) {
	h.mu.Lock()
	if h.runs[now.order.charID] == now {
		delete(h.runs, now.order.charID)
	}
	h.mu.Unlock()
	run := now.run
	log := h.logger.Info
	if errors.Is(run.Err, appautorise.ErrOverpaid) {
		log = h.logger.Error
	}
	log("auto rise ended", zap.Int64("character_id", now.order.charID), zap.String("kind", now.kind), zap.Int64("target", now.order.target),
		zap.String("reason", string(run.Reason)), zap.Int64("gold", run.Budget), zap.Int64("spent", run.Spent), zap.Int("tries", run.Tries),
		zap.Int("from", run.Start), zap.Int("to", run.Level), zap.NamedError("why", run.Err))
}

func (h *Handler) advance(ctx *rtmp.RPCContext, now *going) map[string]interface{} {
	play := &press{handler: h, ctx: ctx, now: now, news: map[string]interface{}{}}
	began := time.Now()
	now.run.Advance(play, func(tries int) bool { return tries >= partTries || time.Since(began) >= partTime })
	if now.run.Reason != appautorise.Going {
		h.finish(now)
	}
	return report(now.run, play.news)
}

type press struct {
	handler *Handler
	ctx     *rtmp.RPCContext
	now     *going
	news    map[string]interface{}
}

func (p *press) Look(left int64) (appautorise.Step, error) {
	o := p.now.order
	o.left = left
	return p.now.look(p.ctx.Context, o)
}

func (p *press) Try(step appautorise.Step) error {
	answer, err := p.handler.calls.Nested(p.ctx, step.Call, step.Args)
	if said, ok := answer.(map[string]interface{}); ok {
		for name, value := range said {
			p.news[name] = value
		}
	}
	return err
}

func (p *press) Gold() (int64, error) {
	char, err := p.handler.sources.Characters.GetByID(p.ctx.Context, p.now.order.charID)
	if err != nil {
		return 0, err
	}
	return char.Gold + char.GoldBind, nil
}

func refusal(words string) map[string]interface{} {
	return map[string]interface{}{"ok": false, "words": words}
}

func report(run *appautorise.Run, news map[string]interface{}) map[string]interface{} {
	return map[string]interface{}{
		"ok": true, "spent": float64(run.Spent), "left": float64(run.Left()), "start": run.Start, "level": run.Level,
		"tries": run.Tries, "reason": string(run.Reason), "words": wordsOf(run.Err), "news": news,
	}
}
