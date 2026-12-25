// Open-sourced by BaoLT

// Maze panel calls. The panel's "level" is the colour of the final chest. Cells seen before are sent as
// numbered keys, because the mini map reads them that way. The blessings are sent as the buffs of the original,
// each once: the panel has four places for them.
package activity

import (
	"context"
	"errors"
	"strconv"

	"mcgame-server/internal/application/maze"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type mazeTravel interface {
	MoveCharacter(ctx *rtmp.RPCContext, characterID int64, mapID, x, y int) error
	NearPoint(ctx *rtmp.RPCContext, characterID int64, x, y int) bool
	NearWanderer(ctx *rtmp.RPCContext, characterID int64, x, y, roam int) bool
	SafePoint(mapID int) (x, y int)
}

type mazePets interface {
	GetActivePetForRecovery(ctx context.Context, charID int64) (*domainpet.Pet, error)
	Save(ctx context.Context, pet *domainpet.Pet) error
}

type mazeBadges interface {
	HasRoom(ctx context.Context, charID int64, tid int) (bool, error)
	AddMedalToBag(ctx context.Context, charID int64, tid, count int) (slot, total int, err error)
}

func (h *Handler) SetMazeBadges(badges mazeBadges) { h.badges = badges }

func (h *Handler) SetMaze(service *maze.Service, travel mazeTravel, pets mazePets) {
	h.maze, h.mazeTravel, h.mazePets = service, travel, pets
}

func (h *Handler) registerMaze(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("getMazePreDate", h.GetMazePreData)
	dispatcher.Register("refreshMaze", h.RefreshMaze)
	dispatcher.Register("enterMaze", h.EnterMaze)
	dispatcher.Register("getMazeData", h.GetMazeData)
	dispatcher.Register("mazeConfirm", h.MazeConfirm)
	dispatcher.Register("mazeSkip", h.MazeSkip)
	dispatcher.Register("mazeLeave", h.MazeLeave)
	dispatcher.Register("mazeRecover", h.MazeRecover)
	dispatcher.Register("mazeBuySkipNum", h.MazeBuySkip)
	dispatcher.Register("mazeBuyRecoverNum", h.MazeBuyRecover)
	dispatcher.Register("answerMazeQuestion", h.AnswerMazeQuestion)
}

func mazePreData(state maze.State) map[string]interface{} {
	return map[string]interface{}{"preData": map[string]interface{}{
		"cost": maze.RefreshGold, "enterNumRemain": state.EntriesLeft(),
		"refreshNumFree": state.FreeLeft(), "level": state.Chest,
	}}
}

var mazeBuffIDs = map[int]int{maze.BlessAttack: 2688, maze.BlessDefence: 2691, maze.BlessSpeed: 2689, maze.BlessHealth: 2690}

func mazeBlessings(blessings []int) interface{} {
	seen := map[string]interface{}{}
	for _, blessing := range blessings {
		if id := mazeBuffIDs[blessing]; id > 0 {
			seen[strconv.Itoa(blessing)] = id
		}
	}
	if len(seen) == 0 {
		return nil
	}
	return seen
}

func mazeRunData(state maze.State) map[string]interface{} {
	if state.Run == nil {
		return nil
	}
	data := map[string]interface{}{
		"actNum": state.Run.Actions, "skipNum": state.Run.Skips, "recoverNum": state.Run.Heals,
		"currentIndex": state.Run.Cell, "mazeBuff": mazeBlessings(state.Buffs),
	}
	for cell := range state.Run.Visited {
		data[strconv.Itoa(cell)] = true
	}
	return data
}

func (h *Handler) refuseMaze(ctx *rtmp.RPCContext, characterID int64, err error) (interface{}, error) {
	messages := map[error]string{
		maze.ErrLevel:      "Cấp độ không đủ, cần cấp 120 mới có thể vào Mê Trận",
		maze.ErrNoEntries:  "Hôm nay đã hết lượt vào Mê Trận",
		maze.ErrRunning:    "Bạn đang ở trong Mê Trận",
		maze.ErrTopChest:   "Đã đạt cấp cao nhất, không thể làm mới",
		maze.ErrNotRunning: "Bạn không ở trong Mê Trận",
		maze.ErrPending:    "Hãy hoàn thành sự kiện của ô này trước",
		maze.ErrNoSkips:    "Đã hết số lần Bỏ qua",
		maze.ErrNoHeals:    "Đã hết số lần Hồi phục",
		maze.ErrCannotSkip: "Sự kiện này không thể bỏ qua",
		errMazeGold:        "Không đủ vàng",
	}
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range messages {
		if errors.Is(err, known) {
			message = text
		}
	}
	h.logger.Warn("maze request refused", zap.Int64("character_id", characterID), zap.Error(err))
	_ = ctx.Connection.SendCallback("onSystemSay", message)
	return nil, nil
}

func (h *Handler) mazePlayer(ctx *rtmp.RPCContext, method string) (int64, error) {
	_, characterID, err := h.characterID(ctx, method)
	if err != nil {
		return 0, err
	}
	if h.maze == nil || h.mazeTravel == nil || ctx.Connection == nil || h.characterRepo == nil {
		return 0, pkgerrors.ErrSystemError
	}
	if ctx.Connection.IsInBattle() {
		return 0, pkgerrors.ErrInBattle
	}
	return characterID, nil
}

func (h *Handler) GetMazePreData(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.mazePlayer(ctx, "GetMazePreData")
	if err != nil {
		return nil, err
	}
	h.payMazeAward(ctx, characterID)
	state, err := h.maze.Progress(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	return mazePreData(state), nil
}

func (h *Handler) GetMazeData(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.mazePlayer(ctx, "GetMazeData")
	if err != nil {
		return nil, err
	}
	state, err := h.maze.Progress(ctx.Context, characterID)
	if err != nil || !state.InRun() {
		return nil, err
	}
	return mazeRunData(state), nil
}

var errMazeGold = errors.New("not enough gold")

func (h *Handler) mazePaid(ctx *rtmp.RPCContext, characterID, gold int64, change func() (maze.State, error)) (maze.State, error) {
	if gold == 0 {
		return change()
	}
	character, err := h.characterRepo.FindByID(ctx.Context, characterID)
	if err != nil {
		return maze.State{}, err
	}
	if character.Gold < gold {
		return maze.State{}, errMazeGold
	}
	character.Gold -= gold
	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		character.Gold += gold
		return maze.State{}, err
	}
	state, err := change()
	if err != nil {
		character.Gold += gold
		if refundErr := h.characterRepo.Update(ctx.Context, character); refundErr != nil {
			h.logger.Error("maze gold not given back", zap.Int64("character_id", characterID), zap.Int64("gold", gold), zap.Error(refundErr))
		}
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": character.Gold})
	return state, err
}

func (h *Handler) RefreshMaze(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.mazePlayer(ctx, "RefreshMaze")
	if err != nil {
		return nil, err
	}
	state, err := h.maze.Progress(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	price := state.RefreshPrice()
	state, err = h.mazePaid(ctx, characterID, int64(price), func() (maze.State, error) {
		return h.maze.Refresh(ctx.Context, characterID, price)
	})
	if err != nil {
		return h.refuseMaze(ctx, characterID, err)
	}
	return mazePreData(state), nil
}

func (h *Handler) mazeExtra(ctx *rtmp.RPCContext, method string, skips, heals int) (interface{}, error) {
	characterID, err := h.mazePlayer(ctx, method)
	if err != nil {
		return nil, err
	}
	state, err := h.mazePaid(ctx, characterID, maze.ExtraGold, func() (maze.State, error) {
		return h.maze.AddExtra(ctx.Context, characterID, skips, heals)
	})
	if err != nil {
		return h.refuseMaze(ctx, characterID, err)
	}
	return mazeRunData(state), nil
}

func (h *Handler) MazeBuySkip(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.mazeExtra(ctx, "MazeBuySkip", 1, 0)
}

func (h *Handler) MazeBuyRecover(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.mazeExtra(ctx, "MazeBuyRecover", 0, 1)
}
