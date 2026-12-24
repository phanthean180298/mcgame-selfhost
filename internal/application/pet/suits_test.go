package pet

import (
	"context"
	"encoding/json"
	"math"
	"testing"

	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func suitTestService(t *testing.T) *Service {
	t.Helper()
	manager := gamedata.NewManager(nil, zap.NewNop())
	for table, rows := range map[string][]string{
		models.TableEquiptSuit: {
			`{"id":1,"suit_prop1":2,"suit_prop_num1":5,"suit_prop2":20,"suit_prop_num2":3,"suit_prop3":26,"suit_prop_num3":300}`,
			`{"id":2,"si_code_name":"FANG","suit_prop1":19,"suit_prop_num1":4,"suit_prop2":27,"suit_prop_num2":1000}`,
		},
		models.TableSkill: {
			`{"id":101,"name":"Fang","code_name":"FANG","level":1,"kind":1,"buff_id":1,"ex_sid1":111,"ex_sid2":111,"ex_sid3":121}`,
			`{"id":102,"name":"Fang","code_name":"FANG","level":2,"kind":1,"buff_id":1,"ex_sid1":112,"ex_sid2":112,"ex_sid3":122,"ex_stone_sid":202}`,
			`{"id":103,"name":"Fang","code_name":"FANG","level":3,"kind":1,"buff_id":1}`,
			`{"id":111,"name":"Fang+","code_name":"FANG1","level":1,"kind":1,"restore_sid":101}`,
			`{"id":112,"name":"Fang+","code_name":"FANG1","level":2,"kind":1,"restore_sid":102,"ex_stone_sid":212}`,
			`{"id":121,"name":"Fang*","code_name":"FANG2","level":1,"kind":1,"restore_sid":101}`,
			`{"id":122,"name":"Fang*","code_name":"FANG2","level":2,"kind":1,"restore_sid":102}`,
			`{"id":202,"name":"Stone Fang","code_name":"STONE","level":2,"kind":1,"restore_stone_sid":102}`,
			`{"id":212,"name":"Stone Fang+","code_name":"STONE1","level":2,"kind":1,"restore_stone_sid":112}`,
			`{"id":301,"name":"Guard","code_name":"GUARD","level":1,"kind":2,"buff_id":2}`,
			`{"id":302,"name":"Other","code_name":"OTHER","level":1,"kind":1}`,
		},
		models.TableBuff: {
			`{"id":1,"percent_flag":1,"prop1":13,"prop_num1":31}`,
			`{"id":2,"percent_flag":1,"prop1":31,"prop_num1":5,"prop2":14,"prop_num2":8,"prop3":4,"prop_num3":10}`,
		},
	} {
		records := make([]json.RawMessage, 0, len(rows))
		for _, row := range rows {
			records = append(records, json.RawMessage(row))
		}
		if err := manager.GetCache().LoadTable(table, records); err != nil {
			t.Fatalf("LoadTable(%s) error = %v", table, err)
		}
	}
	service := NewService(nil, zap.NewNop())
	service.SetGameDataManager(manager)
	return service
}

func piecesOf(suitID, firstSlot int, colors ...int) []wornPetPiece {
	pieces := make([]wornPetPiece, 0, len(colors))
	for index, color := range colors {
		pieces = append(pieces, wornPetPiece{Slot: firstSlot + index, SuitID: suitID, Color: color})
	}
	return pieces
}

func TestOrdinarySuitLinesFollowPiecesAndColour(t *testing.T) {
	service := suitTestService(t)
	cases := []struct {
		name           string
		colors         []int
		hp, defy, hurt float64
	}{
		{"one piece gives nothing", []int{4}, 0, 0, 0},
		{"green pieces do not count", []int{1, 1, 1, 1}, 0, 0, 0},
		{"two blue pieces give half", []int{2, 2}, 2, 0, 0},
		{"best colour that enough pieces reach", []int{4, 4, 3}, 10, 3, 0},
		{"four best pieces give every line double", []int{4, 4, 4, 4}, 10, 6, 6},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			bonuses, skills := service.petSuitBonuses(piecesOf(1, 1, tc.colors...))
			if bonuses.Scaled[1] != tc.hp || bonuses.Named["finalDefy"] != tc.defy || bonuses.Named["finalEnhPhyHurt"] != tc.hurt {
				t.Fatalf("bonuses = %+v, want hp %v defy %v hurt %v", bonuses, tc.hp, tc.defy, tc.hurt)
			}
			if len(skills) != 0 {
				t.Fatalf("ordinary suit strengthened skills: %v", skills)
			}
		})
	}
}

func TestExclusiveSuitNeedsBothPiecesAndTakesTheLowerColour(t *testing.T) {
	service := suitTestService(t)
	if bonuses, skills := service.petSuitBonuses(piecesOf(2, 7, 4)); !bonuses.IsZero() || len(skills) != 0 {
		t.Fatalf("one exclusive piece gave %+v %v", bonuses, skills)
	}
	bonuses, skills := service.petSuitBonuses(piecesOf(2, 7, 4, 3))
	if bonuses.Direct[13] != 4 || math.Abs(bonuses.Named["finalCriticalDamage"]-10) > 1e-9 {
		t.Fatalf("bonuses = %+v, want critical 4 and critical damage 10", bonuses)
	}
	if skills["FANG"] != 3 {
		t.Fatalf("strengthened = %v, want FANG at 3", skills)
	}
}

func TestSkillFormsShownAndUsable(t *testing.T) {
	service := suitTestService(t)
	p := &domainpet.Pet{Property: map[string]interface{}{"skill1": 102}}
	cases := []struct {
		name         string
		powers       petSkillPowers
		shown, lower int
	}{
		{"plain", petSkillPowers{}, 102, 101},
		{"suit", petSkillPowers{suitColors: map[string]int{"FANG": 3}}, 112, 111},
		{"best suit", petSkillPowers{suitColors: map[string]int{"FANG": 4}}, 122, 121},
		{"stone", petSkillPowers{stones: map[int]int{102: 202}}, 202, 101},
		{"stone on suit", petSkillPowers{suitColors: map[string]int{"FANG": 2}, stones: map[int]int{102: 202}}, 212, 111},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			service.syncPetSkillForms(p, tc.powers)
			if got := p.ShownSkill(1); got != tc.shown {
				t.Fatalf("shown = %d, want %d", got, tc.shown)
			}
			for _, asked := range []int{102, tc.shown, 112, 212} {
				if got, ok := service.UsablePetSkill(p, asked); !ok || got != tc.shown {
					t.Fatalf("asked %d: got %d %v, want %d", asked, got, ok, tc.shown)
				}
			}
			for _, asked := range []int{101, 111} {
				if got, ok := service.UsablePetSkill(p, asked); !ok || got != tc.lower {
					t.Fatalf("asked %d: got %d %v, want %d", asked, got, ok, tc.lower)
				}
			}
			for _, asked := range []int{0, 103, 302, 9999} {
				if got, ok := service.UsablePetSkill(p, asked); ok {
					t.Fatalf("asked %d: got %d, want refusal", asked, got)
				}
			}
			data := p.ToDTO()["data"].(map[string]interface{})
			if data["skill1"] != tc.shown {
				t.Fatalf("client skill1 = %v, want %d", data["skill1"], tc.shown)
			}
			if p.Property["skill1"] != 102 {
				t.Fatalf("saved skill changed to %v", p.Property["skill1"])
			}
		})
	}
}

func TestOnlyPassiveSkillsRaiseStats(t *testing.T) {
	service := suitTestService(t)
	p := &domainpet.Pet{Property: map[string]interface{}{"skill1": 101, "skill2": 301}}
	service.syncPetSkillBonuses(p)
	bonuses := p.SkillBonuses()
	if bonuses.Direct[13] != 0 {
		t.Fatalf("active skill gave critical %v", bonuses.Direct[13])
	}
	if bonuses.Named["finalResiCritical"] != 5 || bonuses.Named["finalDefy"] != 8 || bonuses.Scaled[4] != 10 {
		t.Fatalf("passive skill gave %+v", bonuses)
	}
}

func TestLevelUpRaisesOneLearnedSkill(t *testing.T) {
	service := suitTestService(t)
	p := &domainpet.Pet{Level: 1, Property: map[string]interface{}{"skill1": 101}}
	if service.GrowPet(context.Background(), p, 1) {
		t.Fatal("one experience point gave a level")
	}
	if !service.GrowPet(context.Background(), p, domainpet.LevelUpExperience(1)) || p.SkillSlotValue(1) != 102 {
		t.Fatalf("level %d skill %d, want skill 102", p.Level, p.SkillSlotValue(1))
	}
	service.GrowPet(context.Background(), p, domainpet.LevelUpExperience(2)+domainpet.LevelUpExperience(3))
	if p.SkillSlotValue(1) != 103 {
		t.Fatalf("skill %d, want it to stop at 103", p.SkillSlotValue(1))
	}
}

func TestLockedLineAndStarsRaiseTheMainLine(t *testing.T) {
	template := &models.EquiptTemplateTemplate{MainProp1: 6, MainPropNum1: 1000}
	for _, tc := range []struct {
		bound bool
		stars int
		want  int
	}{{false, 0, 1000}, {true, 0, 1080}, {false, 8, 2140}, {true, 8, 2220}} {
		bonuses := domainpet.NewEquipmentStatBonuses()
		item := &domainitem.Item{IsBound: tc.bound, StarLevel: tc.stars, Properties: map[string]interface{}{"bindMainPropNum1": 8}}
		addPetEquipmentItemBonuses(&bonuses, item, template)
		if bonuses.Flat[6] != tc.want {
			t.Fatalf("bound %v stars %d: defence = %d, want %d", tc.bound, tc.stars, bonuses.Flat[6], tc.want)
		}
	}
}
