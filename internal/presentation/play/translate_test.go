package play

import (
	"reflect"
	"testing"
)

func TestTranslateCallbacks(t *testing.T) {
	v := view{maps: fixedMaps{}.Info, selfID: "1"}
	cases := []struct {
		method string
		args   []any
		want   []event
	}{
		{"onScenePlayerEntered", []any{map[string]any{"id": int64(1)}}, nil},
		{"onScenePlayerEntered", []any{map[string]any{"id": int64(2), "name": "Minh", "posX": "5"}},
			[]event{{"world.actor_joined", ActorJoined{Actor: Actor{ID: "2", Name: "Minh", Body: BodyMale, X: 5}}}}},
		{"onCharLeaveScene", []any{int64(2)}, []event{{"world.actor_left", ActorLeft{ActorID: "2"}}}},
		{"onCharTeleport", []any{map[string]any{"cid": int64(2), "posX": 7, "posY": 8}},
			[]event{{"world.actor_moved", ActorMoved{ActorID: "2", X: 7, Y: 8, Instant: true}}}},
		{"onCR", []any{map[string]any{"id": int64(2), "x": 7, "y": 8, "mList": map[string]any{
			"head": map[string]any{"obj": int64(2), "next": map[string]any{"obj": int64(3)}}}}},
			[]event{{"world.actor_moved", ActorMoved{ActorID: "2", X: 7, Y: 8}}, {"world.actor_moved", ActorMoved{ActorID: "3", X: 7, Y: 8}}}},
		{"onMidNote", []any{"<font color='#fff'>Hello</font>"}, []event{{"notice", Notice{Text: "Hello"}}}},
		{"onKickChar", []any{int64(2)}, []event{{"session.ended", SessionEnded{Reason: EndedRemoved}}}},
		{"onCreateChars", []any{map[string]any{}}, nil},
		{"onSomethingElse", []any{"x"}, nil},
		{"onCR", nil, []event{{"world.actor_moved", ActorMoved{}}}},
	}
	for _, c := range cases {
		if got := v.translate(c.method, c.args); !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s = %+v, want %+v", c.method, got, c.want)
		}
	}
}
