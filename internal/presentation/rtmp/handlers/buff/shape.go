// The changed figure of a player, whatever changed it: VIP right or card. Show tells everybody on the map the figure and
// the player the icon in the row of buffs. The player can drop it there, outside of a fight, free of charge. A timer ends
// it on time; it is set when the shape starts and at every login, and the first one that finds the shape over tells it.
package buff

import (
	"context"
	"strconv"
	"time"

	appbuff "mcgame-server/internal/application/buff"
	appitem "mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	noteCallback    = "onSystemMidMsgOrNote"
	noteShapeGone   = "Đã xóa biến hình, bạn trở lại hình dáng ban đầu."
	noteShapeFight  = "Không thể xóa biến hình khi đang chiến đấu."
	shapeEndMargin  = time.Second
	shapeEndTimeout = 10 * time.Second
)

type Shapes struct {
	server      *rtmp.Server
	characters  domainchar.Repository
	itemService *appitem.Service
	logger      *zap.Logger
}

func NewShapes(server *rtmp.Server, characters domainchar.Repository, itemService *appitem.Service, logger *zap.Logger) *Shapes {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Shapes{server: server, characters: characters, itemService: itemService, logger: logger}
}

func (s *Shapes) Show(ctx context.Context, conn *rtmp.Connection, char *domainchar.Character) {
	if s == nil || conn == nil || char == nil {
		return
	}
	if figure := s.itemService.ResolveCharacterResCode(ctx, char); figure > 0 {
		payload := map[string]interface{}{"id": char.ID, "res": figure}
		_ = conn.SendCallback("onSetRes", payload)
		if mapID, _ := conn.GetSceneInfo(); mapID > 0 {
			s.server.GetSceneManager().BroadcastToScene(conn.GetChannelID(), mapID, conn.ID, "onSetRes", payload)
		}
	}
	now := time.Now()
	shape := appbuff.ShapePayload(char, now)
	if shape == nil {
		_ = conn.SendCallback("delBuff", appbuff.ShapeID)
		return
	}
	_ = conn.SendCallback("upLongBuff", shape)
	_ = conn.SendCallback(noteCallback, char.ShapeNote(now))
	s.EndLater(char)
}

func (s *Shapes) EndLater(char *domainchar.Character) {
	if s == nil {
		return
	}
	now := time.Now()
	shape, changed := char.ActiveShape(now)
	if !changed || shape.Until.IsZero() {
		return
	}
	characterID := char.ID
	time.AfterFunc(shape.Until.Sub(now)+shapeEndMargin, func() { s.end(characterID) })
}

func (s *Shapes) end(characterID int64) {
	conn := s.server.GetConnectionByCharacterID(strconv.FormatInt(characterID, 10))
	if conn == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), shapeEndTimeout)
	defer cancel()
	char, err := s.characters.FindByID(ctx, characterID)
	if err != nil || char == nil {
		s.logger.Warn("Shape end not shown", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	if !char.EndShape(time.Now()) {
		return
	}
	if err := s.characters.Update(ctx, char); err != nil {
		s.logger.Warn("Shape end not saved", zap.Int64("character_id", characterID), zap.Error(err))
	}
	s.Show(ctx, conn, char)
	_ = conn.SendCallback(noteCallback, domainchar.ShapeOverNote)
}

func (s *Shapes) drop(ctx *rtmp.RPCContext, characterID int64) error {
	if ctx.Connection.IsInBattle() {
		_ = ctx.Connection.SendCallback(noteCallback, noteShapeFight)
		return nil
	}
	char, err := s.characters.FindByID(ctx.Context, characterID)
	if err != nil {
		return err
	}
	_, changed := char.ActiveShape(time.Now())
	if changed {
		char.ClearShape()
		if err := s.characters.Update(ctx.Context, char); err != nil {
			return err
		}
	}
	s.Show(ctx.Context, ctx.Connection, char)
	if changed {
		_ = ctx.Connection.SendCallback(noteCallback, noteShapeGone)
	}
	return nil
}
