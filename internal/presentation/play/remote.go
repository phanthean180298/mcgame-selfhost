// The road of client-web to the game: the calls of the original program, by their own names, as JSON
// over a WebSocket. It does in the server what client-web/tools/bridge does on a developer's machine,
// so the two must answer alike. Signing in, call limits and handlers are those of the Flash client.
package play

import (
	"context"
	"encoding/json"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/coder/websocket"

	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/pkg/clientaddr"
	"mcgame-server/pkg/rtmp/message"
)

const (
	maxRemoteBytes = 256 << 10
	connectReplyID = 1
)

var remoteApps = regexp.MustCompile(`^(tcn|master/test|scene|line/\d{1,2})$`)

type remoteRequest struct {
	App     string `json:"app"`
	Connect []any  `json:"connect"`
	ID      int64  `json:"id"`
	Call    string `json:"call"`
	Args    []any  `json:"args"`
}

func (s *Server) acceptRemote(w http.ResponseWriter, r *http.Request) {
	ip := clientaddr.OfRequest(r, s.config.TrustProxy)
	if !s.reserve(ip) {
		http.Error(w, "too many connections", http.StatusServiceUnavailable)
		return
	}
	defer s.release(ip)
	socket, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: s.config.AllowedOrigins})
	if err != nil {
		return
	}
	socket.SetReadLimit(maxRemoteBytes)
	s.serveRemote(context.WithoutCancel(r.Context()), socket, ip)
}

func (s *Server) serveRemote(ctx context.Context, socket *websocket.Conn, ip string) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	out := newRemoteTransport(socket)
	conn := s.connections.AllocateConnection()
	conn.SetRemoteIP(ip)
	conn.SetTransport(out)
	defer conn.OnClose()

	written := make(chan struct{})
	go func() {
		defer close(written)
		out.writeLoop(ctx)
	}()
	defer func() {
		_ = out.Close()
		<-written
	}()

	deadline := time.Now().Add(signInTimeout)
	first, ok := readRemote(ctx, socket, deadline)
	if !ok || !openRemote(conn, out, first) {
		return
	}
	for {
		if conn.GetSession().AccountID != "" {
			deadline = time.Time{}
		}
		next, ok := readRemote(ctx, socket, deadline)
		if !ok || next.Call == "" {
			return
		}
		_ = conn.OnUnknownCommandMessage(0, &message.CommandMessage{
			CommandName:   next.Call,
			TransactionID: next.ID,
			DecodedArgs:   append([]any{nil}, next.Args...),
		})
	}
}

func readRemote(ctx context.Context, socket *websocket.Conn, deadline time.Time) (remoteRequest, bool) {
	if !deadline.IsZero() {
		limited, cancel := context.WithDeadline(ctx, deadline)
		defer cancel()
		ctx = limited
	}
	var request remoteRequest
	kind, raw, err := socket.Read(ctx)
	if err != nil || kind != websocket.MessageText || json.Unmarshal(raw, &request) != nil {
		return remoteRequest{}, false
	}
	return request, true
}

func openRemote(conn *rtmp.Connection, out *remoteTransport, first remoteRequest) bool {
	app := strings.Trim(first.App, "/")
	if first.Connect == nil || !remoteApps.MatchString(app) {
		return false
	}
	connect := &message.NetConnectionConnect{ExtraArgs: []any{first.Connect}}
	connect.Command.App = app
	connect.Command.TCURL = "rtmp://browser/" + app
	if err := conn.OnConnect(0, connect); err != nil {
		_ = out.reply(connectReplyID, false, refusal(err))
		return false
	}
	return out.reply(connectReplyID, true, map[string]any{
		"level":       "status",
		"code":        string(message.NetConnectionConnectCodeSuccess),
		"description": "Connection succeeded.",
	}) == nil
}

func refusal(err error) map[string]any {
	answer := map[string]any{
		"level":       "error",
		"code":        string(message.NetConnectionConnectCodeFailed),
		"description": rtmp.PublicMessage(err),
		"application": "",
	}
	if known, ok := err.(interface{ ApplicationCode() string }); ok {
		answer["application"] = known.ApplicationCode()
	}
	return answer
}
