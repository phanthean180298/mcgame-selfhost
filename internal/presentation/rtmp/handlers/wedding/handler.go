// Open-sourced by BaoLT

// Wedding hall requests of the client: the booking panel (bookWeddingHall, cancelWeddingHall,
// enterWeddingHall) and the ring question (changeRing). System event numbers 117, 118 and 119 are the
// wedding start, booking and ring texts of the client's onSysEvent.
package wedding

import (
	"context"
	"errors"
	"strconv"
	"time"

	appwedding "mcgame-server/internal/application/wedding"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	eventStart   = 117
	eventBooked  = 118
	eventRings   = 119
	homeMap      = 200
	genderFemale = 1
)

type Travel interface {
	SafePoint(mapID int) (x, y int)
	MoveCharacter(ctx *rtmp.RPCContext, characterID int64, mapID, x, y int) error
}

type Bag interface {
	CountCarriedItemsByTemplateID(ctx context.Context, characterID int64, templateID int) (int, error)
}

type Characters interface {
	FindByID(ctx context.Context, id int64) (*character.Character, error)
}

type Handler struct {
	service    *appwedding.Service
	characters Characters
	bag        Bag
	travel     Travel
	server     *rtmp.Server
	logger     *zap.Logger
	tally      rtmp.Counter
}

func NewHandler(service *appwedding.Service, characters Characters, bag Bag, travel Travel, server *rtmp.Server, logger *zap.Logger) *Handler {
	return &Handler{service: service, characters: characters, bag: bag, travel: travel, server: server, logger: logger}
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("bookWeddingHall", h.Book)
	dispatcher.Register("cancelWeddingHall", h.Cancel)
	dispatcher.Register("enterWeddingHall", h.Enter)
	dispatcher.Register("changeRing", h.ChangeRing)
}

func (h *Handler) player(ctx *rtmp.RPCContext) (int64, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil || ctx.Connection == nil {
		return 0, pkgerrors.ErrUnauthorized
	}
	if ctx.Connection.IsInBattle() {
		return 0, pkgerrors.ErrInBattle
	}
	return characterID, nil
}

func (h *Handler) connectionOnLine(characterID int64, line int) *rtmp.Connection {
	conn := h.server.GetConnectionByCharacterID(strconv.FormatInt(characterID, 10))
	if conn == nil || conn.GetChannelID() != line {
		return nil
	}
	return conn
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, characterID int64, err error) error {
	messages := map[error]string{
		appwedding.ErrNotMarried:  "Bạn chưa kết hôn, không thể đặt lễ đường",
		appwedding.ErrHeld:        "Hôn lễ của hai bạn đã được tổ chức",
		appwedding.ErrBooked:      "Hai bạn đã đặt lễ đường rồi",
		appwedding.ErrNotBooked:   "Chưa có lễ đường nào được đặt",
		appwedding.ErrTooSoon:     "Cần đặt trước ít nhất 15 phút",
		appwedding.ErrSlotTaken:   "Lễ đường của kênh này đã có người đặt vào giờ đó",
		appwedding.ErrNotOpen:     "Lễ đường chưa mở cửa",
		appwedding.ErrWrongLine:   "Lễ đường nằm ở kênh khác, hãy đổi kênh",
		appwedding.ErrPartnerAway: "Người bạn đời phải có mặt ở cùng kênh",
		appwedding.ErrSilver:      "Không đủ bạc",
		appwedding.ErrInvitation:  "Bạn cần có thiệp mời của hôn lễ này",
	}
	for known, text := range messages {
		if errors.Is(err, known) {
			return ctx.Connection.SendCallback("onSystemSay", text)
		}
	}
	h.logger.Error("wedding request failed", zap.String("method", ctx.Method), zap.Int64("character_id", characterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", "Thao tác chưa thành công, hãy thử lại")
}

func (h *Handler) Run(ctx context.Context) {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			h.emptyClosedHalls(ctx)
		}
	}
}
