// People whose buttons once did nothing: each of them keeps its way to quests, skills, healing and the city.
package npc

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"testing"

	appchar "mcgame-server/internal/application/character"
	apppet "mcgame-server/internal/application/pet"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/creature"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type sentCall struct {
	method string
	args   []interface{}
}

type recorder struct{ calls []sentCall }

func (r *recorder) WriteCommand(_ context.Context, method string, args []interface{}) error {
	r.calls = append(r.calls, sentCall{method, args})
	return nil
}
func (r *recorder) WriteCommandSync(ctx context.Context, method string, args []interface{}) error {
	return r.WriteCommand(ctx, method, args)
}
func (r *recorder) WriteResult(context.Context, int64, interface{}) error { return nil }
func (r *recorder) WriteError(context.Context, int64, error) error        { return nil }
func (r *recorder) Kind() string                                          { return "test" }
func (r *recorder) Close() error                                          { return nil }

func (r *recorder) last(t *testing.T, method string) []interface{} {
	t.Helper()
	for _, call := range slices.Backward(r.calls) {
		if call.method == method {
			return call.args
		}
	}
	t.Fatalf("no %s in %v", method, r.calls)
	return nil
}

func repairCase(t *testing.T, people ...*models.NpcTemplate) (*Handler, *infrartmp.RPCContext, *recorder) {
	t.Helper()
	manager := gamedata.NewManager(nil, zap.NewNop())
	rows := make([]json.RawMessage, 0, len(people))
	for _, person := range people {
		rows = append(rows, mustNPCJSON(t, person))
	}
	if err := manager.GetCache().LoadTable(models.TableNpc, rows); err != nil {
		t.Fatal(err)
	}
	handler := NewHandler(nil, nil, nil, nil, nil, zap.NewNop())
	handler.SetGameDataManager(manager)
	conn, sent := infrartmp.NewConnection(1, nil, nil, zap.NewNop()), &recorder{}
	conn.SetTransport(sent)
	return handler, &infrartmp.RPCContext{Context: context.Background(), CharacterID: "1", Connection: conn}, sent
}

func funcsOf(t *testing.T, menu []interface{}) []string {
	t.Helper()
	options, ok := menu[3].([]map[string]interface{})
	if !ok {
		t.Fatalf("menu options are %T", menu[3])
	}
	list := make([]string, 0, len(options))
	for _, option := range options {
		list = append(list, option["func"].(string))
	}
	return list
}

func TestMenus_LeadToTheQuestsOfThePerson(t *testing.T) {
	for _, npcID := range []int{280, 421, 1227, 1637} {
		handler, ctx, sent := repairCase(t, &models.NpcTemplate{ID: int64(npcID), Name: "Ai", Type: 1})
		if _, err := handler.ClickNpc(ctx, []interface{}{float64(npcID)}); err != nil {
			t.Fatal(err)
		}
		line := fmt.Sprintf("related_quests_%d", npcID)
		if funcs := funcsOf(t, sent.last(t, "onList")); !slices.Contains(funcs, line) {
			t.Fatalf("npc %d offers %v", npcID, funcs)
		}
		if _, err := handler.NpcScript(ctx, []interface{}{line}); err != nil {
			t.Fatal(err)
		}
		if said := sent.last(t, "onNpcMsg"); said[0] != npcID {
			t.Fatalf("npc %d answers as %v", npcID, said)
		}
	}
}

func TestPetShop_OpensItsOwnShop(t *testing.T) {
	handler, ctx, sent := repairCase(t, &models.NpcTemplate{ID: 280, Name: "Tôn Lệ", Type: 2, ShopID: 43})
	if _, err := handler.ClickNpc(ctx, []interface{}{float64(280)}); err != nil {
		t.Fatal(err)
	}
	if _, err := handler.NpcScript(ctx, []interface{}{funcsOf(t, sent.last(t, "onList"))[0]}); err != nil {
		t.Fatal(err)
	}
	if shop := sent.last(t, "onOpenShop")[0]; shop != 43 {
		t.Fatalf("opened shop %v", shop)
	}
}

func TestClassPeople_OpenTheirWindows(t *testing.T) {
	handler, ctx, sent := repairCase(t,
		&models.NpcTemplate{ID: 489, Name: "Đạo Sư Thiên Khung", Type: float64(creature.NPCTypeClassQuest)},
		&models.NpcTemplate{ID: 339, Name: "Tộc Trưởng Bàn Địa", Type: float64(creature.NPCTypeSkill)})
	for npcID, kind := range map[int]int{489: 0, 339: int(creature.NPCTypeSkill)} {
		if _, err := handler.ClickNpc(ctx, []interface{}{float64(npcID)}); err != nil {
			t.Fatal(err)
		}
		talk := sent.last(t, "npcFuncInit")[0].(map[string]interface{})
		if talk["npcId"] != npcID || talk["npcType"] != kind {
			t.Fatalf("npc %d: %v", npcID, talk)
		}
	}
}

func TestWarDoctor_HealsAndLetsPeopleLeave(t *testing.T) {
	handler, ctx, sent := repairCase(t, &models.NpcTemplate{ID: 388, Name: "Y Sĩ", Type: float64(creature.NPCTypeHeal)})
	if _, err := handler.ClickNpc(ctx, []interface{}{float64(388)}); err != nil {
		t.Fatal(err)
	}
	if funcs := funcsOf(t, sent.last(t, "onList")); !slices.Equal(funcs, []string{"open_npc_interaction_388", leaveWarFunc}) {
		t.Fatalf("doctor offers %v", funcs)
	}
}

type weddingMenu struct{ shown []int }

func (w *weddingMenu) ShowWeddingMenu(_ *infrartmp.RPCContext, npcID int) error {
	w.shown = append(w.shown, npcID)
	return nil
}
func (w *weddingMenu) ChooseWedding(*infrartmp.RPCContext, string) error { return nil }

func TestHallKeeper_OffersWeddings(t *testing.T) {
	handler, ctx, _ := repairCase(t, &models.NpcTemplate{ID: 1281, Name: "Quản Lý Lễ Đường", Type: 1})
	menu := &weddingMenu{}
	handler.SetWedding(menu)
	if _, err := handler.ClickNpc(ctx, []interface{}{float64(1281)}); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(menu.shown, []int{1281}) {
		t.Fatalf("shown %v", menu.shown)
	}
}

func TestHealer_HealsThePetAlone(t *testing.T) {
	handler, ctx, sent := repairCase(t, &models.NpcTemplate{ID: 430, Name: "Bác Sĩ", Type: float64(creature.NPCTypeHeal)})
	char := &domainchar.Character{ID: 1, Level: 60, CurrentHP: 40, CurrentMP: 25, MaxHP: 100, MaxMP: 80, MoneyBind: 10000}
	pet := &domainpet.Pet{ID: 77, CharacterID: 1, Level: 20, CurrentHP: 1, CurrentMP: 1, IsFollowing: true}
	handler.charService = appchar.NewService(&npcHealCharacterRepo{char: char}, zap.NewNop())
	handler.SetPetService(apppet.NewService(newNPCHealPetRepo(pet), zap.NewNop()))
	if _, err := handler.NpcFuncOther(ctx, []interface{}{float64(430), float64(2)}); err != nil {
		t.Fatal(err)
	}
	if pet.CurrentHP != pet.MaxHP || pet.CurrentMP != pet.MaxMP || pet.MaxHP <= 1 {
		t.Fatalf("pet has %d/%d and %d/%d", pet.CurrentHP, pet.MaxHP, pet.CurrentMP, pet.MaxMP)
	}
	if char.CurrentHP != 40 || char.MoneyBind >= 10000 {
		t.Fatalf("character HP %d, money %d", char.CurrentHP, char.MoneyBind)
	}
	handler.SetPetService(apppet.NewService(newNPCHealPetRepo(), zap.NewNop()))
	if _, err := handler.NpcFuncOther(ctx, []interface{}{float64(430), float64(2)}); err != nil {
		t.Fatal(err)
	}
	if said := sent.last(t, "onSystemSay")[0]; said != "Bạn không có pet chiến đấu!" {
		t.Fatalf("said %v", said)
	}
}
