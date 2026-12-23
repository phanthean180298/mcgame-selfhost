// One player's session: which operations are allowed when, and how each one maps to the existing
// game calls. Movement is checked here, because the game call stores any position it is given.
package play

import (
	"bytes"
	"crypto/md5"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

type state int

const (
	connected state = iota
	greeted
	signedIn
	inWorld
)

const (
	BodyMale   = "male"
	BodyFemale = "female"

	maxProfession   = 6
	maxNameLength   = 32
	maxSecretLength = 128
	walkSpeed       = 400.0
	walkSlack       = 100.0
	longestWalk     = 2 * time.Second
	gateReach       = 200.0
	moveInterval    = 600 * time.Millisecond
)

type session struct {
	server   *Server
	conn     *rtmp.Connection
	out      *transport
	state    state
	askedAt  time.Time
	tokens   float64
	refilled time.Time
	movedAt  time.Time
	metAt    time.Time
	playerID int64
}

type request struct {
	ID   json.Number     `json:"id"`
	Op   string          `json:"op"`
	Data json.RawMessage `json:"data"`
}

type reply struct {
	ReplyTo json.Number `json:"replyTo"`
	OK      bool        `json:"ok"`
	Data    any         `json:"data,omitempty"`
	Error   *fault      `json:"error,omitempty"`
}

type fault struct {
	Code     ErrorCode `json:"code"`
	Position int       `json:"position,omitempty"`
}

func (s *session) allow(now time.Time) bool {
	s.tokens = math.Min(messageBurst, s.tokens+now.Sub(s.refilled).Seconds()*messagesPerSecond)
	s.refilled = now
	if s.tokens < 1 {
		return false
	}
	s.tokens--
	return true
}

func (s *session) handle(raw []byte) reply {
	var r request
	if err := json.Unmarshal(raw, &r); err != nil || r.Op == "" {
		return failed("0", CodeBadRequest)
	}
	if _, err := r.ID.Int64(); err != nil {
		return failed("0", CodeBadRequest)
	}
	data, code := s.run(r.Op, r.Data)
	s.refresh()
	if code != "" {
		answer := failed(r.ID, code)
		if place, full := data.(*pkgerrors.ServerFull); full {
			answer.Error.Position = place.Position
		}
		return answer
	}
	return reply{ReplyTo: r.ID, OK: true, Data: data}
}

func failed(id json.Number, code ErrorCode) reply {
	return reply{ReplyTo: id, Error: &fault{Code: code}}
}

func (s *session) run(op string, raw json.RawMessage) (any, ErrorCode) {
	switch op {
	case "session.hello":
		return with(raw, connected, s, s.hello)
	case "session.ping":
		return PingReply{ServerTime: time.Now().UnixMilli()}, ""
	case "session.sign_in":
		return with(raw, greeted, s, s.signIn)
	case "character.create":
		return with(raw, signedIn, s, s.create)
	case "character.enter":
		return with(raw, signedIn, s, s.enter)
	case "world.move":
		return with(raw, inWorld, s, s.move)
	case "world.use_gate":
		return with(raw, inWorld, s, s.useGate)
	case "world.go_safe":
		return with(raw, inWorld, s, s.goSafe)
	case "chat.say":
		return with(raw, inWorld, s, s.say)
	case "battle.skills":
		return with(raw, inWorld, s, s.skills)
	case "battle.act":
		return with(raw, inWorld, s, s.act)
	case "battle.finish":
		return with(raw, inWorld, s, s.finish)
	case "bag.list":
		return with(raw, inWorld, s, s.bag)
	case "bag.use":
		return with(raw, inWorld, s, s.useItem)
	case "bag.take_off":
		return with(raw, inWorld, s, s.takeOff)
	default:
		return nil, CodeUnknownOp
	}
}

func with[T any](raw json.RawMessage, needed state, s *session, run func(T) (any, ErrorCode)) (any, ErrorCode) {
	if s.state != needed {
		return nil, CodeWrongState
	}
	var data T
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&data); err != nil {
		return nil, CodeBadRequest
	}
	return run(data)
}

func (s *session) hello(r HelloRequest) (any, ErrorCode) {
	if r.Protocol != ProtocolVersion {
		return nil, CodeOldClient
	}
	s.state = greeted
	return HelloReply{Protocol: ProtocolVersion, ServerTime: time.Now().UnixMilli(), AgeRating: s.server.ageRating()}, ""
}

func (s *session) signIn(r SignInRequest) (any, ErrorCode) {
	name := strings.TrimSpace(r.Username)
	if name == "" || r.Password == "" || len(name) > maxSecretLength || len(r.Password) > maxSecretLength {
		return nil, CodeBadCredentials
	}
	digest := md5.Sum([]byte(r.Password))
	_, err := s.server.dispatcher.Dispatch(s.conn, "onConnectAuth", []any{"L", name, hex.EncodeToString(digest[:]), "", "false", ""})
	var full *pkgerrors.ServerFull
	if errors.As(err, &full) {
		s.askedAt = time.Now()
		return full, CodeServerFull
	}
	if code := codeOf(nil, err); code != "" {
		return nil, code
	}
	account := s.conn.GetSession().AccountID
	if s.server.connections.IsAccountOnline(account, s.conn.ID) {
		if !r.TakeOver {
			s.conn.SetSession("", "", "")
			return nil, CodeAlreadyOnline
		}
		s.server.connections.ForceDisconnectAccount(account, s.conn.ID)
	}
	s.state = signedIn
	return s.characters()
}

func (s *session) characters() (any, ErrorCode) {
	if code := s.call("sendCharList"); code != "" {
		return nil, code
	}
	var list []CharacterSummary
	s.out.update(func(v *view) { list = v.characters })
	return CharacterList{Characters: list, Limit: character.MaxPerAccount}, ""
}

func (s *session) create(r CreateCharacterRequest) (any, ErrorCode) {
	name := strings.TrimSpace(r.Name)
	gender := map[string]float64{BodyMale: 0, BodyFemale: 1}
	body, known := gender[r.Body]
	if !known || r.Profession < 1 || r.Profession > maxProfession {
		return nil, CodeBadRequest
	}
	if name == "" || utf8.RuneCountInString(name) > maxNameLength {
		return nil, CodeNameRefused
	}
	code := s.call("newChar", map[string]any{"name": name, "gender": body, "classId": float64(r.Profession)})
	if code == CodeBadRequest {
		return nil, CodeNameRefused
	}
	if code != "" {
		return nil, code
	}
	return s.characters()
}

func (s *session) enter(r EnterRequest) (any, ErrorCode) {
	id, err := strconv.ParseInt(r.CharacterID, 10, 64)
	if err != nil {
		return nil, CodeBadRequest
	}
	var owned bool
	s.out.update(func(v *view) {
		for _, c := range v.characters {
			owned = owned || c.ID == r.CharacterID
		}
	})
	if !owned {
		return nil, CodeNotFound
	}
	s.out.update(func(v *view) { v.selfID = r.CharacterID })
	if code := s.call("chooseCharactor", id); code != "" {
		return nil, code
	}
	for _, method := range []string{"sceneLogin", "createChars"} {
		if code := s.call(method); code != "" {
			return nil, code
		}
	}
	s.state, s.playerID = inWorld, id
	s.movedAt, s.metAt = time.Now(), time.Now()
	s.out.update(func(v *view) { v.ready, v.selfStale = true, true })
	s.refresh()
	s.resumeBattle()
	return Empty{}, ""
}

func (s *session) move(r MoveRequest) (any, ErrorCode) {
	var self Actor
	var area MapInfo
	var alive bool
	s.out.update(func(v *view) { self, area, alive = v.self, v.maps(v.mapID), v.alive })
	if !alive {
		return nil, CodeDefeated
	}
	if r.X < 0 || r.Y < 0 || r.X > area.Width || r.Y > area.Height {
		return nil, CodeTooFar
	}
	since := time.Since(s.movedAt)
	if since < moveInterval {
		return nil, CodeTooFast
	}
	walked := min(since, longestWalk).Seconds()
	if distance(self.X, self.Y, r.X, r.Y) > walkSpeed*walked+walkSlack {
		return nil, CodeTooFar
	}
	if code := s.call("udcr", map[string]any{"x": float64(r.X), "y": float64(r.Y)}); code != "" {
		return nil, code
	}
	s.movedAt = time.Now()
	s.out.update(func(v *view) { v.self.X, v.self.Y = r.X, r.Y })
	s.meetMonsters(r)
	return Empty{}, ""
}

func (s *session) useGate(r UseGateRequest) (any, ErrorCode) {
	var self Actor
	var area MapInfo
	var alive bool
	s.out.update(func(v *view) { self, area, alive = v.self, v.maps(v.mapID), v.alive })
	for _, gate := range area.Gates {
		if gate.ID != r.GateID {
			continue
		}
		if distance(self.X, self.Y, gate.X, gate.Y) > gateReach {
			return nil, CodeTooFar
		}
		if s.conn.IsInBattle() {
			return nil, CodeInBattle
		}
		if !alive {
			return nil, CodeDefeated
		}
		id, err := strconv.Atoi(gate.ID)
		if err != nil {
			return nil, CodeNotFound
		}
		code := s.call("sceneChange", id)
		s.movedAt = time.Now()
		return Empty{}, code
	}
	return nil, CodeNotFound
}

func distance(x1, y1, x2, y2 int) float64 {
	return math.Hypot(float64(x2-x1), float64(y2-y1))
}

func (s *session) call(method string, args ...any) ErrorCode {
	return codeOf(s.server.dispatcher.Dispatch(s.conn, method, args))
}
