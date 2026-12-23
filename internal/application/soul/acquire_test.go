// Open-sourced by BaoLT

package soul

import (
	"context"
	"encoding/json"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func newAcquireService(t *testing.T, char *domainchar.Character) (*Service, *fakeCharRepo) {
	t.Helper()
	mgr := gamedata.NewManager(nil, zap.NewNop())
	rows := []string{
		`{"id":1,"prop_type":1,"type":-1,"color":0,"level":1,"req_chip":0,"chip":1,"up_exp":100}`,
		`{"id":2,"prop_type":4,"type":-1,"color":0,"level":1,"req_chip":0,"chip":1,"up_exp":100}`,
		`{"id":11,"prop_type":5,"type":-1,"color":1,"level":1,"req_chip":0,"chip":2,"up_exp":200}`,
		`{"id":21,"prop_type":6,"type":-1,"color":2,"level":1,"req_chip":0,"chip":3,"up_exp":300}`,
		`{"id":32,"prop_type":7,"type":-1,"color":3,"level":1,"req_chip":5,"chip":4,"up_exp":400}`,
		`{"id":42,"prop_type":8,"type":-1,"color":4,"level":1,"req_chip":20,"chip":5,"up_exp":500}`,
		`{"id":31,"prop_type":9,"type":1,"color":3,"level":1,"req_chip":5,"chip":4,"up_exp":400}`,
		`{"id":41,"prop_type":11,"type":1,"color":4,"level":1,"req_chip":25,"chip":5,"up_exp":500}`,
	}
	raw := make([]json.RawMessage, 0, len(rows))
	for _, r := range rows {
		raw = append(raw, json.RawMessage(r))
	}
	if err := mgr.GetCache().LoadTable(models.TablePetSoul, raw); err != nil {
		t.Fatalf("LoadTable error = %v", err)
	}
	charRepo := &fakeCharRepo{chars: map[int64]*domainchar.Character{}}
	if char != nil {
		charRepo.chars[char.ID] = char
	}
	svc := NewService(newFakeRepo(), charRepo, mgr, zap.NewNop())
	svc.SetPetFinder(fakePets{77: {ID: 77, CharacterID: 1, Level: 80}, 78: {ID: 78, CharacterID: 2, Level: 80}, 79: {ID: 79, CharacterID: 1, Level: 79}})
	return svc, charRepo
}

type fakePets map[int64]*domainpet.Pet

func (f fakePets) FindByID(_ context.Context, id int64) (*domainpet.Pet, error) {
	return f[id], nil
}

func fillTempBag(t *testing.T, svc *Service, sids ...int) {
	t.Helper()
	state, err := svc.loadCharState(context.Background(), 1)
	if err != nil {
		t.Fatalf("loadCharState: %v", err)
	}
	for i, sid := range sids {
		state.TempBag[i+1] = sid
	}
	if err := svc.saveCharState(context.Background(), 1, state); err != nil {
		t.Fatalf("saveCharState: %v", err)
	}
}

func openSlots(t *testing.T, svc *Service, charID int64, n int) {
	t.Helper()
	state, err := svc.loadCharState(context.Background(), charID)
	if err != nil {
		t.Fatalf("loadCharState: %v", err)
	}
	state.Open = n
	if err := svc.saveCharState(context.Background(), charID, state); err != nil {
		t.Fatalf("saveCharState: %v", err)
	}
}

func TestExchangeSoul_Success(t *testing.T) {
	char := &domainchar.Character{ID: 1, SoulChip: 50}
	svc, charRepo := newAcquireService(t, char)
	ctx := context.Background()
	openSlots(t, svc, 1, 4)

	payload, err := svc.ExchangeSoul(ctx, 1, 41)
	if err != nil {
		t.Fatalf("ExchangeSoul: %v", err)
	}
	if payload["type"].(int) != 1 {
		t.Fatalf("type = %v, want 1", payload["type"])
	}
	if charRepo.chars[1].SoulChip != 25 {
		t.Fatalf("chip after exchange = %d, want 25 (50-25 req_chip)", charRepo.chars[1].SoulChip)
	}
	if payload["chip"].(int64) != 25 {
		t.Fatalf("chip field = %v, want 25", payload["chip"])
	}
	soulData := payload["soulData"].(map[string]any)
	if soulData["sid"].(int) != 41 || soulData["s"].(int) != 1 {
		t.Fatalf("soulData wrong: %+v", soulData)
	}
	state, _ := svc.loadCharState(ctx, 1)
	if state.Slots[1].Sid != 41 {
		t.Fatalf("gem not placed in slot 1: %+v", state.Slots)
	}
}

func TestExchangeSoul_InsufficientChip_Type3(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1, SoulChip: 1})
	openSlots(t, svc, 1, 4)
	payload, err := svc.ExchangeSoul(context.Background(), 1, 41)
	if err != nil {
		t.Fatalf("ExchangeSoul: %v", err)
	}
	if payload["type"].(int) != 3 {
		t.Fatalf("type = %v, want 3 (insufficient chip)", payload["type"])
	}
}

func TestExchangeSoul_BagFull_Type2(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1, SoulChip: 1000})
	ctx := context.Background()
	openSlots(t, svc, 1, 1)
	if _, err := svc.ExchangeSoul(ctx, 1, 41); err != nil {
		t.Fatalf("first exchange: %v", err)
	}
	payload, err := svc.ExchangeSoul(ctx, 1, 41)
	if err != nil {
		t.Fatalf("second exchange: %v", err)
	}
	if payload["type"].(int) != 2 {
		t.Fatalf("type = %v, want 2 (bag full)", payload["type"])
	}
}

func TestExchangeSoul_UnknownId_Type3(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1, SoulChip: 1000})
	openSlots(t, svc, 1, 4)
	payload, err := svc.ExchangeSoul(context.Background(), 1, 99999)
	if err != nil {
		t.Fatalf("ExchangeSoul: %v", err)
	}
	if payload["type"].(int) != 3 {
		t.Fatalf("unknown id type = %v, want 3", payload["type"])
	}
}

func TestExchangeSoul_NonExchangeableRejected_Type3(t *testing.T) {
	svc, charRepo := newAcquireService(t, &domainchar.Character{ID: 1, SoulChip: 1000})
	openSlots(t, svc, 1, 4)
	payload, err := svc.ExchangeSoul(context.Background(), 1, 21)
	if err != nil {
		t.Fatalf("ExchangeSoul: %v", err)
	}
	if payload["type"].(int) != 3 {
		t.Fatalf("type=-1 row should be rejected with type 3, got %v", payload["type"])
	}
	if charRepo.chars[1].SoulChip != 1000 {
		t.Fatalf("rejected exchange must not deduct chip, got %d", charRepo.chars[1].SoulChip)
	}
}

func TestPutSoulToBag_Single(t *testing.T) {
	char := &domainchar.Character{ID: 1, SoulPoints: 100000}
	svc, _ := newAcquireService(t, char)
	ctx := context.Background()
	openSlots(t, svc, 1, 4)
	fillTempBag(t, svc, 21)

	payload, err := svc.PutSoulToBag(ctx, 1, 1)
	if err != nil {
		t.Fatalf("PutSoulToBag: %v", err)
	}
	if payload["f"].(int) != 1 {
		t.Fatalf("f = %v, want 1", payload["f"])
	}
	if payload["index"].(int) != 1 {
		t.Fatalf("index = %v, want 1", payload["index"])
	}
	soulData := payload["soulData"].(map[string]any)
	if soulData["sid"].(int) != 21 {
		t.Fatalf("moved gem sid = %v, want 21", soulData["sid"])
	}
	state, _ := svc.loadCharState(ctx, 1)
	if _, exists := state.TempBag[1]; exists {
		t.Fatalf("temp bag slot 1 should be cleared")
	}
	if state.Slots[soulData["s"].(int)].Sid != 21 {
		t.Fatalf("gem not in char bag: %+v", state.Slots)
	}
}

func TestPutSoulToBag_BagFull(t *testing.T) {
	char := &domainchar.Character{ID: 1, SoulPoints: 100000}
	svc, _ := newAcquireService(t, char)
	ctx := context.Background()
	openSlots(t, svc, 1, 0)
	fillTempBag(t, svc, 21)
	payload, err := svc.PutSoulToBag(ctx, 1, 1)
	if err != nil {
		t.Fatalf("PutSoulToBag: %v", err)
	}
	if payload["f"].(int) != 0 || payload["type"].(int) != 2 {
		t.Fatalf("want f=0 type=2 (bag full), got %+v", payload)
	}
}

func TestPutAllSoulToBag(t *testing.T) {
	char := &domainchar.Character{ID: 1, SoulPoints: 100000}
	svc, _ := newAcquireService(t, char)
	ctx := context.Background()
	openSlots(t, svc, 1, 6)
	fillTempBag(t, svc, 32, 32, 32)
	out, err := svc.PutAllSoulToBag(ctx, 1)
	if err != nil {
		t.Fatalf("PutAllSoulToBag: %v", err)
	}
	if len(out) != 3 {
		t.Fatalf("moved count = %d, want 3", len(out))
	}
	state, _ := svc.loadCharState(ctx, 1)
	if len(state.TempBag) != 0 {
		t.Fatalf("temp bag should be empty, got %d", len(state.TempBag))
	}
	if len(state.Slots) != 3 {
		t.Fatalf("char bag should have 3 gems, got %d", len(state.Slots))
	}
}

func TestPutAllSoulToBag_PartialWhenBagFills(t *testing.T) {
	char := &domainchar.Character{ID: 1, SoulPoints: 100000}
	svc, _ := newAcquireService(t, char)
	ctx := context.Background()
	openSlots(t, svc, 1, 2)
	fillTempBag(t, svc, 32, 32, 32)
	out, err := svc.PutAllSoulToBag(ctx, 1)
	if err != nil {
		t.Fatalf("PutAllSoulToBag: %v", err)
	}
	if len(out) != 2 {
		t.Fatalf("moved count = %d, want 2 (bag holds 2)", len(out))
	}
	state, _ := svc.loadCharState(ctx, 1)
	if len(state.TempBag) != 1 {
		t.Fatalf("1 gem should remain in temp bag, got %d", len(state.TempBag))
	}
}

func TestOpenPetSoulBag_Success(t *testing.T) {
	char := &domainchar.Character{ID: 1, SoulExp: 30000}
	svc, charRepo := newAcquireService(t, char)
	ctx := context.Background()
	petState := defaultPetSoulState()
	petState.OpenNum = 5
	petState.OpenNum2 = 0
	_ = svc.savePetState(ctx, 77, petState)

	payload, err := svc.OpenPetSoulBag(ctx, 1, 77)
	if err != nil {
		t.Fatalf("OpenPetSoulBag: %v", err)
	}
	if payload["openNum2"].(int) != 1 {
		t.Fatalf("openNum2 = %v, want 1", payload["openNum2"])
	}
	if payload["pid"].(int64) != 77 {
		t.Fatalf("pid = %v, want 77", payload["pid"])
	}
	if charRepo.chars[1].SoulExp != 10000 {
		t.Fatalf("soulExp after = %d, want 10000 (30000-20000)", charRepo.chars[1].SoulExp)
	}
	if payload["soulExp"].(int64) != 10000 {
		t.Fatalf("soulExp field = %v, want 10000", payload["soulExp"])
	}
}

func TestOpenPetSoulBag_LockedWhenOpenNumBelow5(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1, SoulExp: 99999})
	ctx := context.Background()
	if _, err := svc.OpenPetSoulBag(ctx, 1, 79); err != ErrPetBagLocked {
		t.Fatalf("want ErrPetBagLocked, got %v", err)
	}
}

func TestOpenPetSoulBag_MaxedAt8(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1, SoulExp: 99999999})
	ctx := context.Background()
	petState := defaultPetSoulState()
	petState.OpenNum = 5
	petState.OpenNum2 = 8
	_ = svc.savePetState(ctx, 77, petState)
	if _, err := svc.OpenPetSoulBag(ctx, 1, 77); err != ErrPetBagMaxed {
		t.Fatalf("want ErrPetBagMaxed, got %v", err)
	}
}

func TestOpenPetSoulBag_InsufficientExp(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1, SoulExp: 100})
	ctx := context.Background()
	petState := defaultPetSoulState()
	petState.OpenNum = 5
	petState.OpenNum2 = 0
	_ = svc.savePetState(ctx, 77, petState)
	if _, err := svc.OpenPetSoulBag(ctx, 1, 77); err != ErrInsufficientExp {
		t.Fatalf("want ErrInsufficientExp, got %v", err)
	}
}

func TestMoveSoul_CharChar_Type1(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1})
	ctx := context.Background()
	openSlots(t, svc, 1, 4)
	_ = svc.AddSoulToSlot(ctx, 1, 1, 11, 50)
	_ = svc.AddSoulToSlot(ctx, 1, 2, 21, 70)

	payload, err := svc.MoveSoul(ctx, 1, 0, 1, 2)
	if err != nil {
		t.Fatalf("MoveSoul: %v", err)
	}
	if payload["type"].(int) != 1 {
		t.Fatalf("type = %v, want 1", payload["type"])
	}
	state, _ := svc.loadCharState(ctx, 1)
	if state.Slots[1].Sid != 21 || state.Slots[2].Sid != 11 {
		t.Fatalf("char slots not swapped: %+v", state.Slots)
	}
}

func TestMoveSoul_PetPet_Type2(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1})
	ctx := context.Background()
	petState := defaultPetSoulState()
	petState.OpenNum = 5
	petState.Slots[1] = SoulSlot{Sid: 11}
	petState.Slots[2] = SoulSlot{Sid: 21}
	_ = svc.savePetState(ctx, 77, petState)

	payload, err := svc.MoveSoul(ctx, 1, 77, 101, 102)
	if err != nil {
		t.Fatalf("MoveSoul: %v", err)
	}
	if payload["type"].(int) != 2 {
		t.Fatalf("type = %v, want 2", payload["type"])
	}
	got, _ := svc.loadPetState(ctx, 77)
	if got.Slots[1].Sid != 21 || got.Slots[2].Sid != 11 {
		t.Fatalf("pet slots not swapped: %+v", got.Slots)
	}
}

func TestMoveSoul_PetFromBag_Type3(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1})
	ctx := context.Background()
	openSlots(t, svc, 1, 4)
	_ = svc.AddSoulToSlot(ctx, 1, 2, 32, 0)
	petState := defaultPetSoulState()
	petState.OpenNum = 5
	petState.Slots[1] = SoulSlot{Sid: 11}
	_ = svc.savePetState(ctx, 77, petState)

	payload, err := svc.MoveSoul(ctx, 1, 77, 101, 2)
	if err != nil {
		t.Fatalf("MoveSoul: %v", err)
	}
	if payload["type"].(int) != 3 {
		t.Fatalf("type = %v, want 3", payload["type"])
	}
	pet, _ := svc.loadPetState(ctx, 77)
	bag, _ := svc.loadCharState(ctx, 1)
	if pet.Slots[1].Sid != 32 {
		t.Fatalf("pet slot should now hold bag gem 32, got %+v", pet.Slots[1])
	}
	if bag.Slots[2].Sid != 11 {
		t.Fatalf("bag slot should now hold pet gem 11, got %+v", bag.Slots[2])
	}
}

func TestMoveSoul_BagFromPet_Type4(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1})
	ctx := context.Background()
	openSlots(t, svc, 1, 4)
	_ = svc.AddSoulToSlot(ctx, 1, 1, 32, 0)
	petState := defaultPetSoulState()
	petState.OpenNum = 5
	petState.Slots[2] = SoulSlot{Sid: 11}
	_ = svc.savePetState(ctx, 77, petState)

	payload, err := svc.MoveSoul(ctx, 1, 77, 1, 102)
	if err != nil {
		t.Fatalf("MoveSoul: %v", err)
	}
	if payload["type"].(int) != 4 {
		t.Fatalf("type = %v, want 4", payload["type"])
	}
	pet, _ := svc.loadPetState(ctx, 77)
	bag, _ := svc.loadCharState(ctx, 1)
	if bag.Slots[1].Sid != 11 {
		t.Fatalf("bag slot should now hold pet gem 11, got %+v", bag.Slots[1])
	}
	if pet.Slots[2].Sid != 32 {
		t.Fatalf("pet slot should now hold bag gem 32, got %+v", pet.Slots[2])
	}
}

func TestMoveSoul_RefusesOtherPetsClosedSlotsAndSameKind(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1})
	ctx := context.Background()
	openSlots(t, svc, 1, 4)
	_ = svc.AddSoulToSlot(ctx, 1, 1, 11, 0)
	petState := defaultPetSoulState()
	petState.Slots[1] = SoulSlot{Sid: 11}
	_ = svc.savePetState(ctx, 77, petState)

	for _, petID := range []int64{0, 78, 500} {
		if _, err := svc.MoveSoul(ctx, 1, petID, 1, 102); err != ErrPetNotOwned {
			t.Fatalf("pet %d: want ErrPetNotOwned, got %v", petID, err)
		}
	}
	for name, move := range map[string][2]int{"same kind": {1, 102}, "closed pet slot": {1, 106}, "closed second row": {1, 109}, "closed bag slot": {1, 5}} {
		payload, err := svc.MoveSoul(ctx, 1, 77, move[0], move[1])
		if err != nil || payload["f"].(int) != 0 {
			t.Fatalf("%s: want f=0, got %+v err=%v", name, payload, err)
		}
	}
	if payload, err := svc.MoveSoul(ctx, 1, 77, 1, 101); err != nil || payload["f"].(int) != 1 {
		t.Fatalf("swapping two gems of one kind should work, got %+v err=%v", payload, err)
	}
}

func TestTempBag_RoundTripAndLoginEmit(t *testing.T) {
	svc, _ := newAcquireService(t, &domainchar.Character{ID: 1, SoulPoints: 100000})
	ctx := context.Background()
	fillTempBag(t, svc, 42)
	emit := svc.TempSoulDataForLogin(ctx, 1)
	if emit["1"].(int) != 42 {
		t.Fatalf("login tempSoulData[1] = %v, want 42", emit["1"])
	}

	s := defaultCharSoulState()
	s.TempBag[2] = 11
	s.TempBag[5] = 21
	got := charSoulStateFromMap(s.ToMap())
	if got.TempBag[2] != 11 || got.TempBag[5] != 21 {
		t.Fatalf("temp bag round-trip mismatch: %+v", got.TempBag)
	}
	if _, leaked := s.LoginObj()["tempSoulData"]; leaked {
		t.Fatalf("tempSoulData must not leak into soulBagData (it is a sibling top-level field)")
	}
}
