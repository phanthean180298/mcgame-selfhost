// A fight between two teams of pets that act by the orders their owners wrote down (domain/petarena/orders.go).
// It runs on the same rules as every other fight, for as many rounds as there are orders, and is filmed from
// the first round, so that it can be watched afterwards. Everybody starts with full health and mana, and
// nothing of it is written back to the pets. An order that aims at somebody who has fallen goes to anybody
// else by chance, as the help of the original says, and so does a skill that may be cast on both teams. The
// client names a skill by the form it shows, so orders are looked up the way a normal fight does it.
package combat

import (
	"errors"
	"fmt"
	"math/rand/v2"
	"slices"

	"mcgame-server/internal/domain/combat"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/petarena"
)

const activeSkillKind = 1

var ErrNoPetTeam = errors.New("a pet match needs two teams")

type matchPet struct {
	petarena.Member
	fighter *combat.Participant
	known   []int
	usable  map[int]int
}

type petMatch struct {
	battle *combat.Battle
	rules  combat.SkillGetter
	pets   []*matchPet
}

func (s *Service) PlayPets(home, away []petarena.Member) (petarena.Match, error) {
	if len(home) == 0 || len(away) == 0 {
		return petarena.Match{}, ErrNoPetTeam
	}
	match := &petMatch{
		battle: combat.NewBattle(combat.BattleTypePVP, 0),
		rules:  NewGamedataSkillAdapter(s.getGameDataManager()),
	}
	for _, member := range home {
		match.enter(s.matchPet(member, combat.SidePlayer))
	}
	for _, member := range away {
		match.enter(s.matchPet(member, combat.SideEnemy))
	}
	match.battle.Start()
	return match.play(), nil
}

func (s *Service) matchPet(member petarena.Member, side combat.Side) *matchPet {
	place := member.Place
	if side == combat.SidePlayer {
		place += combat.PosPlayerCharCenter.ToInt()
	}
	s.populateBattlePetCreatureData(member.Pet)
	fighter := s.buildPetParticipantFromPet(member.Pet, member.Pet.CharacterID, place)
	fighter.ID = participantAt(place)
	fighter.Side = side
	fighter.CurrentHP, fighter.CurrentMP = fighter.MaxHP, fighter.MaxMP
	pet := &matchPet{Member: member, fighter: fighter, usable: map[int]int{}}
	for _, learned := range member.Pet.LearnedSkillSlots() {
		if form, ok := s.activeSkill(member.Pet, learned.ID); ok {
			pet.known = append(pet.known, learned.ID)
			pet.usable[learned.ID] = form
		}
	}
	for _, order := range member.Orders {
		if form, ok := s.activeSkill(member.Pet, order.Skill); ok {
			pet.usable[order.Skill] = form
		}
	}
	return pet
}

func (s *Service) activeSkill(pet *domainpet.Pet, skillID int) (int, bool) {
	form, isKnown := pet.SkillForm(skillID), slices.ContainsFunc(pet.LearnedSkillSlots(), func(learned domainpet.PetSkill) bool { return learned.ID == skillID })
	if !isKnown && s.petService != nil {
		form, isKnown = s.petService.UsablePetSkill(pet, skillID)
	}
	data := s.getGameDataManager()
	if !isKnown || data == nil {
		return 0, false
	}
	template := data.GetSkill(form)
	return form, template != nil && int(template.Kind) == activeSkillKind
}

func (m *petMatch) enter(pet *matchPet) {
	m.pets = append(m.pets, pet)
	m.battle.AddParticipant(pet.fighter)
}

func (m *petMatch) play() petarena.Match {
	match := petarena.Match{Film: &petarena.Film{Opening: m.opening()}}
	for match.Rounds < petarena.MatchRounds {
		processor := combat.NewTurnProcessor(m.battle, m.rules)
		for _, pet := range m.pets {
			if pet.fighter.IsAlive {
				processor.SetCommand(m.command(pet, match.Rounds))
			}
		}
		result := processor.ProcessRound()
		match.Rounds++
		for _, step := range combat.BuildPlaybackRounds(result.Actions) {
			match.Film.Steps = append(match.Film.Steps, step)
		}
		if result.BattleEnded {
			match.Result = petarena.TeamLost
			if result.Winner == combat.SidePlayer {
				match.Result = petarena.TeamWon
			}
			break
		}
	}
	match.Film.Steps = append(match.Film.Steps, []map[string]interface{}{{"end": true}})
	return match
}

func (m *petMatch) opening() map[string]interface{} {
	return map[string]interface{}{
		"battleFieldId": m.battle.ID,
		"cList":         m.battle.ToDTO()["cList"],
		"guest":         false,
		"sneakFlag":     0,
		"bossFlag":      false,
		"airBattle":     false,
	}
}

func (m *petMatch) command(pet *matchPet, round int) *combat.BattleCommand {
	order := m.order(pet, round)
	command := &combat.BattleCommand{ActorID: pet.fighter.ID, ActionType: combat.ClientActionAttack}
	foes := m.battle.GetAliveParticipants(otherSide(pet.fighter.Side))
	form, isUsable := pet.usable[order.Skill]
	switch {
	case order.Skill == petarena.PlainGuard:
		command.ActionType = combat.ClientActionDefend
	case isUsable:
		command.ActionType = combat.ClientActionSkill
		command.SkillID, command.SkillLevel = form, 1
		command.TargetID = aim(m.goals(pet.fighter, m.rules.GetSkillInfo(command.SkillID), foes), order.Target)
	default:
		command.TargetID = aim(foes, order.Target)
	}
	return command
}

func (m *petMatch) order(pet *matchPet, round int) petarena.Order {
	if len(pet.Orders) > 0 {
		return pet.Orders[round%len(pet.Orders)]
	}
	choice := append([]int{petarena.PlainBlow}, pet.known...)
	return petarena.Order{Skill: choice[rand.IntN(len(choice))], Target: petarena.TargetByChance}
}

func (m *petMatch) goals(actor *combat.Participant, info *combat.SkillInfo, foes []*combat.Participant) []*combat.Participant {
	friends := m.battle.GetAliveParticipants(actor.Side)
	if info == nil {
		return foes
	}
	if info.Rule != nil && info.Rule.Revive {
		if fallen := m.fallen(actor.Side); len(fallen) > 0 {
			return fallen
		}
		return friends
	}
	switch info.CombatTarget {
	case combat.TargetSelf, combat.TargetSelfPlayer, combat.TargetSelfPet:
		return []*combat.Participant{actor}
	case combat.TargetTeam, combat.TargetAllTeam, combat.TargetRandomTeam, combat.TargetTeamPlayer, combat.TargetTeamPet, combat.TargetDeadTeam:
		return friends
	case combat.TargetAnyone, combat.TargetAll, combat.TargetRandomAll, combat.TargetPlayer, combat.TargetAllDead:
		if rand.IntN(2) == 0 {
			return friends
		}
	}
	return foes
}

func (m *petMatch) fallen(side combat.Side) []*combat.Participant {
	fallen := []*combat.Participant{}
	for _, pet := range m.pets {
		if pet.fighter.Side == side && !pet.fighter.IsAlive {
			fallen = append(fallen, pet.fighter)
		}
	}
	return fallen
}

func aim(goals []*combat.Participant, target int) string {
	if len(goals) == 0 {
		return ""
	}
	switch target {
	case petarena.TargetStrongest:
		return most(goals, func(p *combat.Participant) int { return p.Attack + p.MagicAttack })
	case petarena.TargetWeakest:
		return most(goals, func(p *combat.Participant) int { return -p.CurrentHP })
	case petarena.TargetFastest:
		return most(goals, func(p *combat.Participant) int { return p.Speed })
	}
	if seat := target - petarena.TargetPlaces; seat >= 0 && seat < len(petarena.TeamPlaces) {
		for _, goal := range goals {
			if goal.Position%combat.PosPlayerCharCenter.ToInt() == petarena.TeamPlaces[seat] {
				return goal.ID
			}
		}
	}
	return goals[rand.IntN(len(goals))].ID
}

func most(goals []*combat.Participant, worth func(*combat.Participant) int) string {
	return slices.MaxFunc(goals, func(one, two *combat.Participant) int { return worth(one) - worth(two) }).ID
}

func otherSide(side combat.Side) combat.Side {
	if side == combat.SidePlayer {
		return combat.SideEnemy
	}
	return combat.SidePlayer
}

func participantAt(place int) string { return fmt.Sprintf("team_%d", place) }
