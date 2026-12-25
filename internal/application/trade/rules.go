// What may be traded, and the words of a refusal.
//
// A mark is a digest of a thing as the other side saw it when it was locked. A trade is refused if
// the thing differs afterwards, for example a stack that was split or a pet whose skills were removed.
package trade

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"time"

	apppet "mcgame-server/internal/application/pet"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
)

var (
	errSelf          = errors.New("Không thể giao dịch với chính mình.")
	errBusy          = errors.New("Bạn đang giao dịch với người khác.")
	errOtherBusy     = errors.New("Đối phương đang giao dịch với người khác.")
	errNoTrade       = errors.New("Giao dịch không còn nữa.")
	errExecuting     = errors.New("Giao dịch đang được thực hiện.")
	errAlreadyLocked = errors.New("Bạn đã khóa giao dịch rồi.")
	errNotLocked     = errors.New("Cả hai bên phải khóa giao dịch trước!")
	errAmount        = errors.New("Số tiền không hợp lệ.")
	errMoney         = errors.New("Bạn không đủ tiền.")
	errGold          = errors.New("Bạn không đủ vàng.")
	errCurrency      = errors.New("Một bên không còn đủ tiền hoặc vàng.")
	errTooMany       = errors.New("Mỗi lần chỉ giao dịch được 5 vật phẩm.")
	errDuplicate     = errors.New("Một vật phẩm hoặc pet được đặt hai lần.")
	errItemGone      = errors.New("Vật phẩm không còn trong túi đồ.")
	errItemBound     = errors.New("Vật phẩm đã khóa không thể giao dịch.")
	errItemChanged   = errors.New("Vật phẩm đã thay đổi sau khi khóa giao dịch.")
	errBagFull       = errors.New("Không có đủ không gian túi đồ!")
	errPetGone       = errors.New("Không tìm thấy pet này.")
	errPetBound      = errors.New("Pet đã khóa không thể giao dịch.")
	errPetBusy       = errors.New("Hãy cho pet nghỉ trước khi giao dịch.")
	errPetGuards     = errors.New("Pet đang canh giữ, không thể giao dịch.")
	errPetWears      = errors.New("Hãy tháo trang bị của pet trước khi giao dịch.")
	errPetSouls      = errors.New("Hãy tháo Mệnh Hồn của pet trước khi giao dịch.")
	errPetsFull      = errors.New("Không đủ Ô Pet!")
	errNothingMoved  = errors.New("Giao dịch thất bại, không có gì được trao đổi.")
)

func PetRefusal(p *domainpet.Pet, owner *domainchar.Character) error {
	switch {
	case p == nil || owner == nil:
		return errPetGone
	case p.IsBound():
		return errPetBound
	case p.IsFollowing || p.IsMounting || p.ClientState() != int(domainpet.PetStateRest):
		return errPetBusy
	case apppet.IsGuarding(owner, p.ID):
		return errPetGuards
	case p.HasSouls():
		return errPetSouls
	case p.HasEquippedItems():
		return errPetWears
	}
	return nil
}

func PetPlaces(char *domainchar.Character) int {
	return min(char.PetMaxNum, domainpet.MaxPets)
}

func ItemMark(it *domainitem.Item) string {
	seen := *it
	seen.SlotIndex = 0
	seen.UpdatedAt = time.Time{}
	return digest(seen)
}

func PetMark(p *domainpet.Pet) string {
	seen := *p
	seen.CurrentHP, seen.CurrentMP = 0, 0
	seen.UpdatedAt = time.Time{}
	return digest(seen)
}

func digest(value any) string {
	data, err := json.Marshal(value)
	if err != nil {
		return ""
	}
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}
