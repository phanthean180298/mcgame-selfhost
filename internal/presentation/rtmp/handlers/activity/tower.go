// Open-sourced by BaoLT

// Phantom tower fights, started from the tower's keeper. The monsters are the ones the game data names for
// the tower; it has neither their formation nor their level, so a floor has one leader with two guards and
// gains a level every three floors.
package activity

import (
	"context"
	"errors"
	"fmt"

	apppetarena "mcgame-server/internal/application/petarena"
	"mcgame-server/internal/application/tower"
	"mcgame-server/internal/application/trials"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const towerFloorsPerLevel = 3

var (
	towerLeaders = []int{763, 764, 765, 766, 767, 768}
	towerGuards  = []int{769, 770, 771, 772, 773, 774}

	errTowerHonor = errors.New("not enough honor for the advanced seat")
	errTowerLost  = errors.New("seat holder won the fight")

	towerMessages = map[error]string{
		tower.ErrLevel:           "Cấp 60 trở lên mới có thể vào Ảo Ma Tháp",
		tower.ErrTop:             "Đã vượt qua tầng 400",
		tower.ErrReset:           "Mỗi tuần chỉ thiết lập lại 1 lần",
		tower.ErrClosed:          "Từ 3 – 8 giờ mỗi ngày là thời gian sắp xếp, không thể tu luyện",
		tower.ErrNoFloor:         "Hãy khiêu chiến thành công ít nhất 1 tầng Ảo Ma Tháp",
		tower.ErrBusy:            "Đang tu luyện hoặc chưa nhận thưởng",
		tower.ErrUsed:            "Hôm nay đã hết lượt tu luyện cao cấp",
		tower.ErrTraining:        "Không thể hủy bỏ khi tu luyện cao cấp",
		tower.ErrNothing:         "Tu luyện đủ 10 phút mới có phần thưởng",
		tower.ErrSeat:            "Phòng tu luyện này đang có người",
		apppetarena.ErrNoDuelPet: "Chưa thiết lập pet chiến đấu, không thể tham gia tu luyện hoặc cướp đoạt",
		errTowerHonor:            "Không đủ điểm chiến tích",
		errTowerLost:             "Khiêu chiến thất bại, không cướp được phòng tu luyện",
		errMazeGold:              "Không đủ vàng",
	}
)

type TowerDuels interface {
	HasDuelPet(ctx context.Context, charID int64) error
	Duel(ctx context.Context, attackerID, defenderID int64) (bool, error)
}

func (h *Handler) SetTower(service *tower.Service, duels TowerDuels) {
	h.tower, h.towerRooms, h.towerDuels = service, tower.NewRooms(), duels
}

func (h *Handler) refuseTower(ctx *rtmp.RPCContext, characterID int64, err error) error {
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range towerMessages {
		if errors.Is(err, known) {
			message = text
		}
	}
	h.logger.Warn("phantom tower request refused", zap.Int64("character_id", characterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", message)
}

func towerFloor(number int) trials.Floor {
	index := number - 1
	return trials.Floor{
		Level:     tower.MinLevel + index/towerFloorsPerLevel,
		Boss:      []int{towerLeaders[index%len(towerLeaders)]},
		Creatures: []int{towerGuards[index%len(towerGuards)], towerGuards[(index+1)%len(towerGuards)]},
	}
}

func (h *Handler) TowerProgress(ctx context.Context, characterID int64) (climbed, top int, err error) {
	if h.tower == nil {
		return 0, 0, pkgerrors.ErrSystemError
	}
	state, err := h.tower.View(ctx, characterID)
	return state.Climbed, state.Top, err
}

func (h *Handler) ChallengeTower(ctx *rtmp.RPCContext) error {
	character, err := h.gamePlayer(ctx, "ChallengeTower")
	if err != nil {
		return err
	}
	if h.tower == nil || h.combatService == nil || h.gameData == nil {
		return pkgerrors.ErrSystemError
	}
	if ctx.Connection.IsInBattle() {
		return nil
	}
	number, err := h.tower.Challenge(ctx.Context, character.ID, character.Level)
	if err != nil {
		return h.refuseTower(ctx, character.ID, err)
	}
	if character.CurrentHP <= 0 {
		return ctx.Connection.SendCallback("onSystemSay", "Hãy hồi phục HP trước khi chiến đấu")
	}
	connection := ctx.Connection
	battle, err := h.combatService.StartPVEBattleWithMultipleEnemies(context.Background(), character.ID, 0, connection.GetChannelID(), h.trialEnemies(towerFloor(number)), connection.IsPlayerInFront())
	if err != nil {
		return err
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		if winner == combatdomain.SidePlayer {
			h.towerBeaten(connection, character.ID, number)
		}
	}
	h.openMenuBattle(ctx, character.ID, battle)
	return nil
}

func (h *Handler) towerBeaten(connection *rtmp.Connection, characterID int64, number int) {
	if _, err := h.tower.Beaten(context.Background(), characterID, number); err != nil {
		h.logger.Error("tower win not saved", zap.Int64("character_id", characterID), zap.Int("floor", number), zap.Error(err))
		return
	}
	_ = connection.SendCallback("onSystemSay", fmt.Sprintf("Đã vượt qua tầng %d Ảo Ma Tháp", number))
}

func (h *Handler) restartTower(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	if h.tower == nil {
		return nil, pkgerrors.ErrSystemError
	}
	err := h.payGame(ctx, character, tower.ResetGold, func() error {
		_, err := h.tower.Restart(ctx.Context, character.ID)
		return err
	})
	if err != nil {
		return nil, h.refuseTower(ctx, character.ID, err)
	}
	return nil, ctx.Connection.SendCallback("onSystemSay", "Đã thiết lập lại, hãy khiêu chiến từ tầng 1")
}
