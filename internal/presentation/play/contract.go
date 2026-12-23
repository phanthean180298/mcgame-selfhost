// The browser protocol, version 1. These types are the single source: cmd/protogen writes
// docs/protocol/play.ts from them, and a test fails when that file is out of date. The names are
// this project's own and do not follow the old client. Ids are strings, because a browser number
// cannot hold every 64-bit id.
package play

const ProtocolVersion = 1

type ErrorCode string

const (
	CodeBadRequest     ErrorCode = "bad_request"
	CodeUnknownOp      ErrorCode = "unknown_op"
	CodeWrongState     ErrorCode = "wrong_state"
	CodeOldClient      ErrorCode = "old_client"
	CodeBadCredentials ErrorCode = "bad_credentials"
	CodeLocked         ErrorCode = "account_locked"
	CodeAlreadyOnline  ErrorCode = "already_online"
	CodeUnavailable    ErrorCode = "server_unavailable"
	CodeTooFast        ErrorCode = "too_fast"
	CodeNameTaken      ErrorCode = "name_taken"
	CodeNameRefused    ErrorCode = "name_refused"
	CodeNotFound       ErrorCode = "not_found"
	CodeTooFar         ErrorCode = "too_far"
	CodeInBattle       ErrorCode = "in_battle"
	CodeFollowsLeader  ErrorCode = "follows_leader"
	CodeSwitchedOff    ErrorCode = "switched_off"
	CodeInternal       ErrorCode = "internal"
	CodeNotInBattle    ErrorCode = "not_in_battle"
	CodeNotEnoughMP    ErrorCode = "not_enough_mp"
	CodeDefeated       ErrorCode = "defeated"
	CodeNotUsable      ErrorCode = "not_usable"
	CodeCharacterLimit ErrorCode = "character_limit"
	CodeServerFull     ErrorCode = "server_full"
	CodePlayTimeOver   ErrorCode = "play_time_over"
	CodeNoIdentity     ErrorCode = "identity_required"
)

var ErrorCodes = []ErrorCode{
	CodeBadRequest, CodeUnknownOp, CodeWrongState, CodeOldClient, CodeBadCredentials, CodeLocked,
	CodeAlreadyOnline, CodeUnavailable, CodeTooFast, CodeNameTaken, CodeNameRefused, CodeNotFound,
	CodeTooFar, CodeInBattle, CodeFollowsLeader, CodeSwitchedOff, CodeInternal,
	CodeNotInBattle, CodeNotEnoughMP, CodeDefeated, CodeNotUsable, CodeCharacterLimit, CodeServerFull,
	CodePlayTimeOver, CodeNoIdentity,
}

type Empty struct{}

type HelloRequest struct {
	Protocol int `json:"protocol"`
}

type HelloReply struct {
	Protocol   int    `json:"protocol"`
	ServerTime int64  `json:"serverTime"`
	AgeRating  string `json:"ageRating"`
}

type SignInRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
	TakeOver bool   `json:"takeOver"`
}

type CharacterSummary struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Level      int    `json:"level"`
	Profession int    `json:"profession"`
	Body       string `json:"body" ts:"Body"`
}

type CharacterList struct {
	Characters []CharacterSummary `json:"characters"`
	Limit      int                `json:"limit"`
}

type CreateCharacterRequest struct {
	Name       string `json:"name"`
	Profession int    `json:"profession"`
	Body       string `json:"body" ts:"Body"`
}

type EnterRequest struct {
	CharacterID string `json:"characterId"`
}

type MoveRequest struct {
	X int `json:"x"`
	Y int `json:"y"`
}

type UseGateRequest struct {
	GateID string `json:"gateId"`
}

type PingReply struct {
	ServerTime int64 `json:"serverTime"`
}

type Gate struct {
	ID      string `json:"id"`
	X       int    `json:"x"`
	Y       int    `json:"y"`
	ToMapID int    `json:"toMapId"`
}

type MapInfo struct {
	ID     int    `json:"id"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
	Gates  []Gate `json:"gates"`
}

type Actor struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Level      int    `json:"level"`
	Profession int    `json:"profession"`
	Body       string `json:"body" ts:"Body"`
	X          int    `json:"x"`
	Y          int    `json:"y"`
}

type WorldEntered struct {
	Map    MapInfo `json:"map"`
	Self   Actor   `json:"self"`
	Others []Actor `json:"others"`
}

type ActorJoined struct {
	Actor Actor `json:"actor"`
}

type ActorLeft struct {
	ActorID string `json:"actorId"`
}

type ActorMoved struct {
	ActorID string `json:"actorId"`
	X       int    `json:"x"`
	Y       int    `json:"y"`
	Instant bool   `json:"instant"`
}

type Notice struct {
	Text string `json:"text"`
}

type SessionEnded struct {
	Reason string `json:"reason" ts:"EndReason"`
}

type Operation struct {
	Name    string
	Request any
	Reply   any
}

var Operations = []Operation{
	{"session.hello", HelloRequest{}, HelloReply{}},
	{"session.sign_in", SignInRequest{}, CharacterList{}},
	{"session.ping", Empty{}, PingReply{}},
	{"character.create", CreateCharacterRequest{}, CharacterList{}},
	{"character.enter", EnterRequest{}, Empty{}},
	{"world.move", MoveRequest{}, Empty{}},
	{"world.use_gate", UseGateRequest{}, Empty{}},
	{"world.go_safe", Empty{}, Empty{}},
	{"chat.say", SayRequest{}, Empty{}},
	{"battle.skills", Empty{}, SkillList{}},
	{"battle.act", BattleActRequest{}, Empty{}},
	{"battle.finish", Empty{}, BattleRewards{}},
	{"bag.list", Empty{}, Bag{}},
	{"bag.use", BagItemRequest{}, Bag{}},
	{"bag.take_off", BagItemRequest{}, Bag{}},
}

type EventType struct {
	Name string
	Data any
}

var Events = []EventType{
	{"world.entered", WorldEntered{}},
	{"world.actor_joined", ActorJoined{}},
	{"world.actor_left", ActorLeft{}},
	{"world.actor_moved", ActorMoved{}},
	{"self.changed", SelfState{}},
	{"chat.message", ChatMessage{}},
	{"battle.started", BattleStarted{}},
	{"battle.round", BattleRound{}},
	{"bag.changed", Empty{}},
	{"notice", Notice{}},
	{"session.ended", SessionEnded{}},
}

const (
	EndedElsewhere = "signed_in_elsewhere"
	EndedRemoved   = "removed_by_staff"
	EndedShutdown  = "server_closing"
	EndedTooFast   = "too_many_messages"
	EndedPlayTime  = "play_time_over"
)

var EndReasons = []string{EndedElsewhere, EndedRemoved, EndedShutdown, EndedTooFast, EndedPlayTime}
