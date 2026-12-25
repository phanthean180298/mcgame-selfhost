// Medicines that do more than heal: growth and life for a pet, refills of the blood bag, energy, vigour and
// a fresh start for the attribute points. Amounts, levels and the two uses a day are those of the original
// text. As in the original client, a pet takes growth medicine only while it is less than five levels above
// its owner. Pet loyalty never drops on this server, so loyalty medicine is refused and kept. Life medicine
// 1533 states no amount and has no effect.
package item

import (
	"context"
	"fmt"
	"time"

	"mcgame-server/internal/application/bloodbag"
	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	petLifeMedicine     = 1534
	resetMedicine       = 995
	resetMedicineNovice = 1475
	resetNoviceMaxLevel = 39
	energyWater         = 2021
	energyWaterAmount   = 100
	energyWaterHalf     = 2077
	vigourWater         = 2797
	dailyWaterUses      = 2
	petLevelsAboveOwner = 5
	targetIsPet         = 2
	petBagSlotOffset    = 2
)

const (
	notePickPet     = UseRefusal("Hãy chọn pet để dùng vật phẩm này")
	notePetTooHigh  = UseRefusal("Cấp của pet đã quá cao so với nhân vật")
	notePetTooLow   = UseRefusal("Cấp của pet chưa đủ để dùng vật phẩm này")
	notePetLifeFull = UseRefusal("Thọ mệnh của pet đang đầy")
	noteLoyaltyFull = UseRefusal("Độ trung thành của pet đang đầy")
	noteBagFilled   = UseRefusal("Túi cứu thương không chứa thêm được nữa")
	noteEnergyFull  = UseRefusal("Năng lượng đang đầy")
	noteVigourFull  = UseRefusal("Sức lực đang đầy")
	noteNoPoints    = UseRefusal("Bạn chưa cộng điểm thuộc tính nào")
	noteNoviceOnly  = UseRefusal("Chỉ nhân vật cấp 1 đến 39 dùng được vật phẩm này")
	noteDailyLimit  = UseRefusal("Hôm nay bạn đã dùng đủ số lần cho phép")
)

type petGrowth struct {
	exp   int64
	level int
}

var petGrowthMedicines = map[int]petGrowth{
	961: {30000, 0}, 962: {150000, 0}, 964: {300000, 0}, 1585: {300000, 0},
	1586: {2000000, 30}, 1587: {6400000, 40}, 1836: {12500000, 50}, 3339: {100000000, 80},
}

var loyaltyMedicines = map[int]bool{425: true, 426: true, 427: true}

type bagRefill struct {
	slot   int
	amount int64
}

var bagRefills = map[int]bagRefill{
	2037: {bloodbag.CharacterMP, 1000000}, 2038: {bloodbag.CharacterHP, 1000000},
	2846: {bloodbag.CharacterMP, 50000}, 2847: {bloodbag.CharacterHP, 50000},
}

type petGrower interface {
	petLifeRestoreService
	GrowPet(ctx context.Context, pet *domainpet.Pet, amount int64) bool
}

type BloodBagFiller interface {
	Add(ctx context.Context, charID int64, slot int, amount int64) (bloodbag.Reserve, error)
}

type EnergyRestorer interface {
	RestoreActpoint(ctx context.Context, charID int64, level, amount, percent int) (total int, restored bool, err error)
}

type medicineSources struct {
	bloodBag BloodBagFiller
	energy   EnergyRestorer
	uses     quest.DailyCounts
}

func (s *Service) SetMedicineSources(bag BloodBagFiller, energy EnergyRestorer, uses quest.DailyCounts) {
	s.medicine = medicineSources{bloodBag: bag, energy: energy, uses: uses}
}

func isPetMedicine(templateID int) bool {
	return petGrowthMedicines[templateID].exp > 0 || loyaltyMedicines[templateID] || templateID == petLifeMedicine
}

type medicineEffectHandler struct {
	service *Service
	potion  potionEffectHandler
}

func (h *medicineEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return int(tpl.Type) == 501
}

func (h *medicineEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	id := int(tpl.ID)
	if isPetMedicine(id) {
		return h.treatPet(ctx, uctx, char, it, id)
	}
	if refill, ok := bagRefills[id]; ok {
		return h.fillBag(ctx, uctx, char.ID, refill, int(tpl.UseType))
	}
	switch id {
	case resetMedicine, resetMedicineNovice:
		return h.resetPoints(ctx, char, id)
	case energyWater:
		return h.restoreEnergy(ctx, char, id, energyWaterAmount, 0)
	case energyWaterHalf:
		return h.restoreEnergy(ctx, char, id, 0, 50)
	case vigourWater:
		return h.restoreVigour(ctx, char, id)
	}
	return h.potion.Apply(ctx, uctx, char, it, tpl)
}

func (h *medicineEffectHandler) treatPet(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, id int) (*ItemEffectResult, error) {
	if uctx == nil || uctx.PetID <= 0 {
		return nil, notePickPet
	}
	pets, ok := h.service.petService.(petGrower)
	if !ok {
		return nil, pkgerrors.ErrCannotUseItem
	}
	pet, err := pets.GetPetDetail(ctx, char.ID, uctx.PetID)
	if err != nil {
		return nil, err
	}
	leveled := false
	growth, grows := petGrowthMedicines[id]
	switch {
	case loyaltyMedicines[id]:
		return nil, noteLoyaltyFull
	case !grows && pet.Life >= domainpet.MaxLife:
		return nil, notePetLifeFull
	case !grows:
		pet.Life = domainpet.MaxLife
	case pet.Level < growth.level:
		return nil, notePetTooLow
	case pet.Level >= min(char.Level+petLevelsAboveOwner, domainpet.MaxPetLevel):
		return nil, notePetTooHigh
	default:
		leveled = pets.GrowPet(ctx, pet, growth.exp)
	}
	pet.LockBySpending(it.IsBound)
	if err := pets.Save(ctx, pet); err != nil {
		return nil, err
	}
	result := NewEffectResult()
	result.UpdatedPets = []*domainpet.Pet{pet}
	result.PetsLeveled = leveled
	return result, nil
}

func (h *medicineEffectHandler) fillBag(ctx context.Context, uctx *UseContext, charID int64, refill bagRefill, useType int) (*ItemEffectResult, error) {
	if h.service.medicine.bloodBag == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	slot := refill.slot
	if useType == 3 && uctx != nil && uctx.TargetType == targetIsPet {
		slot += petBagSlotOffset
	}
	reserve, err := h.service.medicine.bloodBag.Add(ctx, charID, slot, refill.amount)
	if pkgerrors.Is(err, bloodbag.ErrInvalidAmount) {
		return nil, noteBagFilled
	}
	if err != nil {
		return nil, err
	}
	return pushed(fmt.Sprintf("Túi cứu thương thêm %d điểm.", refill.amount), map[string]interface{}{"ep": reserve.Text()}), nil
}

func (h *medicineEffectHandler) resetPoints(ctx context.Context, char *character.Character, id int) (*ItemEffectResult, error) {
	if id == resetMedicineNovice && char.Level > resetNoviceMaxLevel {
		return nil, noteNoviceOnly
	}
	if !char.ResetAttributes() {
		return nil, noteNoPoints
	}
	maxHP, maxMP := h.service.EffectiveMax(ctx, char)
	char.SyncToEffectiveMax(maxHP, maxMP)
	bonuses := h.service.AggregateEquipmentStats(ctx, char.ID)
	return pushed("Đã đặt lại điểm thuộc tính.", character.BuildStatRefreshUPPPayloadWithEquipment(char, bonuses)), nil
}

func (h *medicineEffectHandler) restoreEnergy(ctx context.Context, char *character.Character, id, amount, percent int) (*ItemEffectResult, error) {
	energy := h.service.medicine.energy
	if energy == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	if percent > 0 {
		if err := h.service.checkDailyUse(ctx, char.ID, id); err != nil {
			return nil, err
		}
	}
	total, restored, err := energy.RestoreActpoint(ctx, char.ID, char.Level, amount, percent)
	if err != nil {
		return nil, err
	}
	if !restored {
		return nil, noteEnergyFull
	}
	if percent > 0 {
		if err := h.service.countDailyUse(ctx, char.ID, id); err != nil {
			return nil, err
		}
	}
	return pushed("Năng lượng đã hồi phục.", map[string]interface{}{"actpoint": total}), nil
}

func (h *medicineEffectHandler) restoreVigour(ctx context.Context, char *character.Character, id int) (*ItemEffectResult, error) {
	if char.Vigor >= char.MaxVigor {
		return nil, noteVigourFull
	}
	if err := h.service.checkDailyUse(ctx, char.ID, id); err != nil {
		return nil, err
	}
	if err := h.service.countDailyUse(ctx, char.ID, id); err != nil {
		return nil, err
	}
	char.Vigor = char.MaxVigor
	return pushed("Sức lực đã đầy.", map[string]interface{}{"vigor": char.Vigor}), nil
}

func dailyUseKind(id int) string { return fmt.Sprintf("item_%d", id) }

func (s *Service) checkDailyUse(ctx context.Context, charID int64, id int) error {
	if s.medicine.uses == nil {
		return pkgerrors.ErrCannotUseItem
	}
	counts, err := s.medicine.uses.List(ctx, charID, time.Now().In(models.GameTimezone))
	if err != nil {
		return err
	}
	if counts[dailyUseKind(id)] >= dailyWaterUses {
		return noteDailyLimit
	}
	return nil
}

func (s *Service) countDailyUse(ctx context.Context, charID int64, id int) error {
	_, err := s.medicine.uses.Add(ctx, charID, time.Now().In(models.GameTimezone), dailyUseKind(id), 1)
	return err
}

func pushed(message string, properties map[string]interface{}) *ItemEffectResult {
	result := NewEffectResult()
	result.Message = message
	result.ClientPushes = []ClientPush{{Method: "onUPP", Payload: properties}}
	return result
}
