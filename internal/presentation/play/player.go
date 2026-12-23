// Own stats, chat, the bag and the way back after a defeat. Stats and the bag are read from the
// game services and sent whole, so the browser never has to add up single changes.
package play

import (
	"context"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"go.uber.org/zap"
)

const (
	refreshInterval = time.Second
	longestMessage  = 200
	channelMap      = 0
	channelWorld    = 1
)

func said(o map[string]any) []event {
	scope, known := map[int]string{channelMap: ScopeMap, channelWorld: ScopeWorld}[integer(o["channelId"])]
	plain := strings.TrimSpace(markup.ReplaceAllString(text(o["msg"]), ""))
	if !known || plain == "" {
		return nil
	}
	return []event{{"chat.message", ChatMessage{Scope: scope, ActorID: text(o["id"]), Name: text(o["name"]), Text: plain}}}
}

func (s *session) say(r SayRequest) (any, ErrorCode) {
	channel, known := map[string]int{ScopeMap: channelMap, ScopeWorld: channelWorld}[r.Scope]
	message := strings.TrimSpace(r.Text)
	if !known || message == "" || strings.HasPrefix(message, "/") || utf8.RuneCountInString(message) > longestMessage {
		return nil, CodeBadRequest
	}
	return Empty{}, s.call("say", nil, nil, float64(channel), message)
}

func (s *session) keepFresh(ctx context.Context) {
	ticker := time.NewTicker(refreshInterval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.refresh()
		}
	}
}

func (s *session) refresh() {
	var id string
	var self, bag bool
	fighting := s.conn.IsInBattle()
	s.out.update(func(v *view) {
		if !v.ready {
			return
		}
		id, self, bag = v.selfID, v.selfStale && !fighting, v.bagStale
		v.selfStale, v.bagStale = v.selfStale && fighting, false
	})
	var events []event
	if self {
		if state, err := s.server.players.State(context.Background(), number(id)); err != nil {
			s.server.logger.Warn("Browser stats not refreshed", zap.String("character_id", id), zap.Error(err))
		} else {
			s.out.update(func(v *view) { v.alive, v.self.Level = state.HP > 0, state.Level })
			events = append(events, event{"self.changed", state})
		}
	}
	if bag {
		events = append(events, event{"bag.changed", Empty{}})
	}
	_ = s.out.send(events)
}

func number(id string) int64 {
	value, _ := strconv.ParseInt(id, 10, 64)
	return value
}

func (s *session) bag(Empty) (any, ErrorCode) {
	items, err := s.server.players.Bag(context.Background(), s.playerID)
	if err != nil {
		return nil, codeOf(nil, err)
	}
	return Bag{Items: items}, ""
}

func (s *session) item(id string) (BagItem, ErrorCode) {
	if s.conn.IsInBattle() {
		return BagItem{}, CodeInBattle
	}
	items, err := s.server.players.Bag(context.Background(), s.playerID)
	if err != nil {
		return BagItem{}, codeOf(nil, err)
	}
	for _, item := range items {
		if item.ID == id {
			return item, ""
		}
	}
	return BagItem{}, CodeNotFound
}

func (s *session) useItem(r BagItemRequest) (any, ErrorCode) {
	item, code := s.item(r.ID)
	if code != "" {
		return nil, code
	}
	usable := item.Kind == ItemConsumable || item.Kind == ItemEquipment
	if !usable || item.Place != PlaceBag {
		return nil, CodeNotUsable
	}
	if code := s.call("useItem", float64(0), float64(0), number(item.ID)); code != "" {
		return nil, unusable(code)
	}
	var unfinished bool
	s.out.update(func(v *view) { unfinished, v.unfinished, v.selfStale = v.unfinished, false, true })
	if unfinished {
		return nil, CodeNotUsable
	}
	return s.bag(Empty{})
}

func (s *session) takeOff(r BagItemRequest) (any, ErrorCode) {
	item, code := s.item(r.ID)
	if code != "" {
		return nil, code
	}
	if item.Place != PlaceWorn {
		return nil, CodeNotUsable
	}
	if code := s.call("equipOff", number(item.ID)); code != "" {
		return nil, unusable(code)
	}
	s.out.update(func(v *view) { v.selfStale = true })
	return s.bag(Empty{})
}

func unusable(code ErrorCode) ErrorCode {
	if code == CodeInternal || code == CodeBadRequest {
		return CodeNotUsable
	}
	return code
}

func (s *session) goSafe(Empty) (any, ErrorCode) {
	if s.conn.IsInBattle() {
		return nil, CodeInBattle
	}
	result, err := s.server.dispatcher.Dispatch(s.conn, "toSafe", nil)
	if code := codeOf(result, err); code != "" {
		return nil, code
	}
	at := object(result)
	if at == nil {
		return nil, CodeTooFast
	}
	s.movedAt = time.Now()
	var moved ActorMoved
	s.out.update(func(v *view) {
		v.self.X, v.self.Y, v.selfStale = integer(at["posX"]), integer(at["posY"]), true
		moved = ActorMoved{ActorID: v.selfID, X: v.self.X, Y: v.self.Y, Instant: true}
	})
	_ = s.out.send([]event{{"world.actor_moved", moved}})
	return Empty{}, ""
}
