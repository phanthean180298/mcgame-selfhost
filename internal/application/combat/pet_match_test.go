package combat

import (
	"encoding/json"
	"testing"

	"go.uber.org/zap"

	apppet "mcgame-server/internal/application/pet"
	"mcgame-server/internal/domain/combat"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/petarena"
	"mcgame-server/internal/gamedata"
)

const (
	testBolt    = 9001
	testPassive = 9002
	testUnknown = 9003
	testStrong  = 9004
)

func matchService(t *testing.T) *Service {
	t.Helper()
	rows := []json.RawMessage{
		json.RawMessage(`{"id":9001,"name":"Bolt","type":6,"kind":1,"target_type":4,"target_num":1,"attack_num":1,"description":"Gây 100% sát thương ma pháp cho 1 mục tiêu"}`),
		json.RawMessage(`{"id":9002,"name":"Passive","type":11,"kind":2,"target_type":2}`),
		json.RawMessage(`{"id":9003,"name":"Not learned","type":6,"kind":1,"target_type":4,"target_num":1,"attack_num":1}`),
		json.RawMessage(`{"id":9004,"name":"Strong bolt","type":6,"kind":1,"target_type":4,"target_num":1,"attack_num":1,"restore_stone_sid":9001}`),
	}
	manager := gamedata.NewManager(nil, zap.NewNop())
	if err := manager.GetCache().LoadTable("TBL_SKILL", rows); err != nil {
		t.Fatal(err)
	}
	service := &Service{logger: zap.NewNop()}
	service.SetGameDataManager(manager)
	return service
}

func matchMember(place, hp int, attack float64, orders ...petarena.Order) petarena.Member {
	return petarena.Member{Place: place, Orders: orders, Pet: &domainpet.Pet{
		ID: int64(place), CharacterID: 7, Name: "pet", Level: 60, MaxHP: hp, MaxMP: 1000, CurrentHP: 1,
		Property: map[string]interface{}{
			"finalAttack": attack, "finalMAttack": attack, "finalHit": 100000.0, "finalSpeed": 100.0,
			"skill1": testBolt, "skill2": testPassive,
		},
	}}
}

func TestPlayPets_StrongerTeamWinsAndTheFilmEnds(t *testing.T) {
	service := matchService(t)
	strong := []petarena.Member{matchMember(5, 100000, 50000), matchMember(6, 100000, 50000)}
	weak := []petarena.Member{matchMember(5, 200, 1)}
	won, err := service.PlayPets(strong, weak)
	if err != nil || won.Result != petarena.TeamWon {
		t.Fatalf("strong against weak: %v, %v", won.Result, err)
	}
	lost, err := service.PlayPets(weak, strong)
	if err != nil || lost.Result != petarena.TeamLost {
		t.Fatalf("weak against strong: %v, %v", lost.Result, err)
	}
	last, _ := won.Film.Steps[len(won.Film.Steps)-1].([]map[string]interface{})
	if len(last) != 1 || last[0]["end"] != true || last[0]["type"] != nil {
		t.Fatalf("the film must end without a report: %v", last)
	}
	fighters, _ := won.Film.Opening["cList"].(map[string]interface{})
	if len(fighters) != 3 || fighters["15"] == nil || fighters["16"] == nil || fighters["5"] == nil {
		t.Fatalf("places of the opening: %v", fighters)
	}
	if strong[0].Pet.CurrentHP != 1 {
		t.Fatal("a match must not touch the pet itself")
	}
}

func TestPlayPets_NobodyFallsInTime(t *testing.T) {
	wall := []petarena.Member{matchMember(5, 1_000_000_000, 1)}
	match, err := matchService(t).PlayPets(wall, []petarena.Member{matchMember(5, 1_000_000_000, 1)})
	if err != nil || match.Result != petarena.TeamNotOver || match.Rounds != petarena.MatchRounds {
		t.Fatalf("got %v after %d rounds, %v", match.Result, match.Rounds, err)
	}
	if _, err := json.Marshal(match.Film); err != nil {
		t.Fatal(err)
	}
}

func TestPlayPets_NeedsTwoTeams(t *testing.T) {
	if _, err := matchService(t).PlayPets(nil, []petarena.Member{matchMember(5, 10, 1)}); err == nil {
		t.Fatal("an empty team must be refused")
	}
}

func testMatch(t *testing.T, home, away []petarena.Member) *petMatch {
	t.Helper()
	service := matchService(t)
	match := &petMatch{battle: combat.NewBattle(combat.BattleTypePVP, 0), rules: NewGamedataSkillAdapter(service.getGameDataManager())}
	for _, member := range home {
		match.enter(service.matchPet(member, combat.SidePlayer))
	}
	for _, member := range away {
		match.enter(service.matchPet(member, combat.SideEnemy))
	}
	match.battle.Start()
	return match
}

func TestCommand_FollowsTheOrdersInTurn(t *testing.T) {
	home := []petarena.Member{matchMember(5, 100, 1,
		petarena.Order{Skill: testBolt, Target: petarena.TargetPlaces},
		petarena.Order{Skill: petarena.PlainGuard, Target: petarena.TargetByChance},
		petarena.Order{Skill: petarena.PlainBlow, Target: petarena.TargetStrongest},
		petarena.Order{Skill: testPassive, Target: petarena.TargetWeakest},
		petarena.Order{Skill: testUnknown, Target: petarena.TargetWeakest},
	)}
	away := []petarena.Member{matchMember(8, 500, 5), matchMember(5, 300, 9), matchMember(9, 100, 1)}
	match := testMatch(t, home, away)
	want := []struct {
		action, skill int
		target        string
	}{
		{combat.ClientActionSkill, testBolt, "team_8"},
		{combat.ClientActionDefend, 0, ""},
		{combat.ClientActionAttack, 0, "team_5"},
		{combat.ClientActionAttack, 0, "team_9"},
		{combat.ClientActionAttack, 0, "team_9"},
	}
	for round := range 2 * len(want) {
		expected, got := want[round%len(want)], match.command(match.pets[0], round)
		if got.ActionType != expected.action || got.SkillID != expected.skill || got.TargetID != expected.target {
			t.Errorf("round %d: got action %d skill %d target %q, want %v", round, got.ActionType, got.SkillID, got.TargetID, expected)
		}
	}
}

func TestCommand_KnowsASkillByTheFormTheClientShows(t *testing.T) {
	service := matchService(t)
	member := matchMember(5, 100, 1, petarena.Order{Skill: testStrong}, petarena.Order{Skill: testBolt})
	member.Pet.SetSkillForms(map[int]int{testBolt: testStrong})
	pets := apppet.NewService(nil, zap.NewNop())
	pets.SetGameDataManager(service.getGameDataManager())
	service.SetPetService(pets)
	pet := service.matchPet(member, combat.SidePlayer)
	if pet.usable[testStrong] != testStrong || pet.usable[testBolt] != testStrong {
		t.Fatalf("usable skills: %v", pet.usable)
	}
	if _, ok := pet.usable[testPassive]; ok || len(pet.known) != 1 {
		t.Fatalf("known skills: %v, %v", pet.known, pet.usable)
	}
}

func TestCommand_FallenTargetGoesToAnybodyElse(t *testing.T) {
	home := []petarena.Member{matchMember(5, 100, 1, petarena.Order{Skill: petarena.PlainBlow, Target: petarena.TargetPlaces + 4})}
	match := testMatch(t, home, []petarena.Member{matchMember(9, 100, 1), matchMember(6, 100, 1)})
	if got := match.command(match.pets[0], 0).TargetID; got != "team_9" {
		t.Fatalf("the fifth place from the left is place 9, got %s", got)
	}
	match.pets[1].fighter.TakeDamage(1000)
	if got := match.command(match.pets[0], 1).TargetID; got != "team_6" {
		t.Fatalf("got %s", got)
	}
}

func TestCommand_WithoutOrdersUsesOnlyOwnActiveSkills(t *testing.T) {
	match := testMatch(t, []petarena.Member{matchMember(5, 100, 1)}, []petarena.Member{matchMember(5, 100, 1)})
	seen := map[int]bool{}
	for round := range 200 {
		seen[match.command(match.pets[0], round).SkillID] = true
	}
	if len(seen) != 2 || !seen[0] || !seen[testBolt] {
		t.Fatalf("used %v", seen)
	}
}
