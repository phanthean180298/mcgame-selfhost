// The browser gateway: a WebSocket endpoint that feeds the same dispatcher and game handlers as the
// Flash client. Only browser pages from the allowed origins may connect. One session at a time
// reads its own messages in order; the game's own rate limits apply as well.
package play

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"sync"
	"time"

	"github.com/coder/websocket"
	"go.uber.org/zap"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/config"
	"mcgame-server/internal/infrastructure/rtmp"
)

const (
	maxMessageBytes   = 16 << 10
	writeTimeout      = 10 * time.Second
	signInTimeout     = 60 * time.Second
	silenceTimeout    = 60 * time.Second
	messagesPerSecond = 20
	messageBurst      = 40
	shutdownTimeout   = 5 * time.Second
)

type Connections interface {
	AllocateConnection() *rtmp.Connection
	IsAccountOnline(accountID string, excludeConnID uint32) bool
	ForceDisconnectAccount(accountID string, excludeConnID uint32) int
}

type Dispatcher interface {
	Dispatch(conn *rtmp.Connection, method string, args []any) (any, error)
}

type Maps interface {
	Info(mapID int) MapInfo
}

type Players interface {
	State(ctx context.Context, characterID int64) (SelfState, error)
	Skills(ctx context.Context, characterID int64) ([]Skill, error)
	Bag(ctx context.Context, characterID int64) ([]BagItem, error)
	Battle(characterID string) *combat.Battle
	Rejoin(conn *rtmp.Connection, characterID string) *combat.Battle
}

type Server struct {
	config      config.PlayHTTPConfig
	channelID   int
	connections Connections
	dispatcher  Dispatcher
	maps        Maps
	players     Players
	logger      *zap.Logger
	http        *http.Server
	ageRating   func() string
	mu          sync.Mutex
	open        int
	perIP       map[string]int
}

func NewServer(cfg config.PlayHTTPConfig, channelID int, connections Connections, dispatcher Dispatcher, maps Maps, players Players, logger *zap.Logger) *Server {
	s := &Server{config: cfg, channelID: channelID, connections: connections, dispatcher: dispatcher, maps: maps, players: players, logger: logger, ageRating: func() string { return "" }, perIP: map[string]int{}}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /play", s.accept)
	s.http = &http.Server{Addr: cfg.Address(), Handler: mux, ReadHeaderTimeout: 5 * time.Second, ConnContext: rememberConn}
	return s
}

func (s *Server) SetAgeRating(ageRating func() string) { s.ageRating = ageRating }

func (s *Server) Start() error {
	s.logger.Info("Browser gateway starting", zap.String("addr", s.config.Address()))
	listener, err := net.Listen("tcp", s.config.Address())
	if err != nil {
		return fmt.Errorf("browser gateway: %w", err)
	}
	if err := s.http.Serve(gatheringListener{listener}); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return fmt.Errorf("browser gateway: %w", err)
	}
	return nil
}

func (s *Server) Stop() {
	ctx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	_ = s.http.Shutdown(ctx)
}

func (s *Server) accept(w http.ResponseWriter, r *http.Request) {
	ip := s.clientIP(r)
	if !s.reserve(ip) {
		http.Error(w, "too many connections", http.StatusServiceUnavailable)
		return
	}
	defer s.release(ip)
	socket, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: s.config.AllowedOrigins})
	if err != nil {
		return
	}
	socket.SetReadLimit(maxMessageBytes)
	s.serve(context.WithoutCancel(r.Context()), socket, ip)
}

func (s *Server) serve(ctx context.Context, socket *websocket.Conn, ip string) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	out := newTransport(socket, gatheringOf(ctx), view{maps: s.maps.Info, findBattle: s.players.Battle})
	conn := s.connections.AllocateConnection()
	conn.SetRemoteIP(ip)
	conn.SetAppName("scene/")
	conn.SetChannelID(s.channelID)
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

	current := &session{server: s, conn: conn, out: out, askedAt: time.Now(), tokens: messageBurst, refilled: time.Now()}
	defer current.leave()
	go current.keepFresh(ctx)
	for {
		raw, err := s.read(ctx, socket, current)
		if err != nil {
			return
		}
		if !current.allow(time.Now()) {
			_ = out.push(map[string]any{"event": "session.ended", "data": SessionEnded{Reason: EndedTooFast}})
			return
		}
		conn.UpdateLastActive()
		if out.push(current.handle(raw)) != nil {
			return
		}
	}
}

func (s *Server) read(ctx context.Context, socket *websocket.Conn, current *session) ([]byte, error) {
	limit := silenceTimeout
	if current.state < signedIn {
		limit = time.Until(current.askedAt.Add(signInTimeout))
	}
	ctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	kind, raw, err := socket.Read(ctx)
	if err == nil && kind != websocket.MessageText {
		return json.RawMessage("null"), nil
	}
	return raw, err
}

func (s *Server) clientIP(r *http.Request) string {
	if s.config.TrustProxy {
		if ip := net.ParseIP(r.Header.Get("X-Real-IP")); ip != nil {
			return ip.String()
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return ""
	}
	return host
}

func (s *Server) reserve(ip string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.open >= s.config.MaxConnections || s.perIP[ip] >= s.config.MaxPerIP {
		return false
	}
	s.open++
	s.perIP[ip]++
	return true
}

func (s *Server) release(ip string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.open--
	if s.perIP[ip]--; s.perIP[ip] <= 0 {
		delete(s.perIP, ip)
	}
}
