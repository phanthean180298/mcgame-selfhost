// The battle operations. The game rolls for a meeting with monsters when it is asked; here that
// question is asked by the server while the character walks, so a client cannot leave it out.
package play

import (
	"context"
	"time"

	"mcgame-server/internal/domain/combat"
)

const meetInterval = 3 * time.Second

var gameActions = map[string]int{
	ActionAttack: combat.ClientActionAttack,
	ActionSkill:  combat.ClientActionSkill,
	ActionItem:   combat.ClientActionItem,
	ActionDefend: combat.ClientActionDefend,
	ActionEscape: combat.ClientActionEscape,
}

func (s *session) meetMonsters(at MoveRequest) {
	if time.Since(s.metAt) < meetInterval || s.conn.IsInBattle() {
		return
	}
	s.metAt = time.Now()
	_ = s.call("cbom", float64(at.X), float64(at.Y))
}

func (s *session) resumeBattle() {
	var id string
	s.out.update(func(v *view) { id = v.selfID })
	battle := s.server.players.Rejoin(s.conn, id)
	if battle == nil {
		return
	}
	var events []event
	s.out.update(func(v *view) { events = v.battleStarted(battle, true) })
	_ = s.out.send(events)
}

func (s *session) fight() combat.BattleSnapshot {
	var battle *combat.Battle
	s.out.update(func(v *view) { battle = v.battle })
	if battle == nil {
		return combat.BattleSnapshot{}
	}
	return battle.Snapshot(0)
}

func (s *session) skills(Empty) (any, ErrorCode) {
	skills, err := s.server.players.Skills(context.Background(), s.playerID)
	if err != nil {
		return nil, codeOf(nil, err)
	}
	return SkillList{Skills: skills}, ""
}

func (s *session) act(r BattleActRequest) (any, ErrorCode) {
	action, known := gameActions[r.Action]
	if !known {
		return nil, CodeBadRequest
	}
	fight := s.fight()
	if fight.ID == "" || fight.Ended {
		return nil, CodeNotInBattle
	}
	command := map[string]any{"action": float64(action), "tid": float64(r.Target), "id": float64(0), "level": float64(1)}
	switch r.Action {
	case ActionAttack, ActionSkill:
		if !fight.HasPlace(r.Target) {
			return nil, CodeBadRequest
		}
	case ActionItem:
		command["id"] = float64(number(r.ItemID))
	}
	if r.Action == ActionSkill {
		skill, code := s.skill(r.SkillID, fight)
		if code != "" {
			return nil, code
		}
		command["id"], command["level"] = float64(skill.ID), float64(skill.Level)
	}
	if r.Action == ActionItem {
		if code := s.potion(r.ItemID); code != "" {
			return nil, code
		}
	}
	return Empty{}, s.call("battleUpdateCmd", []any{command})
}

func (s *session) skill(id int, fight combat.BattleSnapshot) (Skill, ErrorCode) {
	skills, err := s.server.players.Skills(context.Background(), s.playerID)
	if err != nil {
		return Skill{}, codeOf(nil, err)
	}
	for _, skill := range skills {
		if skill.ID != id {
			continue
		}
		for _, p := range fight.Participants {
			if p.EntityType == combat.ParticipantTypeCharacter && p.EntityID == s.playerID && p.CurrentMP < skill.MPCost {
				return Skill{}, CodeNotEnoughMP
			}
		}
		return skill, ""
	}
	return Skill{}, CodeNotFound
}

func (s *session) potion(id string) ErrorCode {
	items, err := s.server.players.Bag(context.Background(), s.playerID)
	if err != nil {
		return codeOf(nil, err)
	}
	for _, item := range items {
		if item.ID != id {
			continue
		}
		if item.Kind != ItemConsumable {
			return CodeNotUsable
		}
		return ""
	}
	return CodeNotFound
}

func (s *session) finish(Empty) (any, ErrorCode) {
	fight := s.fight()
	if fight.ID == "" {
		return nil, CodeNotInBattle
	}
	if !fight.Ended {
		return nil, CodeInBattle
	}
	if code := s.call("battlePlayEnd", fight.ID); code != "" {
		return nil, code
	}
	settled := s.fight()
	s.out.update(func(v *view) { v.battle, v.selfStale = nil, true })
	s.movedAt = time.Now()
	return rewards(settled.Result.CharacterReward(s.playerID)), ""
}

func (s *session) leave() {
	if fight := s.fight(); fight.ID != "" && fight.Ended {
		_ = s.call("battlePlayEnd", fight.ID)
	}
}

func rewards(r *combat.CharacterReward) BattleRewards {
	result := BattleRewards{Items: []Loot{}}
	if r == nil {
		return result
	}
	result.Exp, result.Money, result.LeveledUp = r.ExpReward, r.MoneyReward, r.LeveledUp
	for _, drop := range r.ItemRewards {
		kind := ItemKind(integer(drop.ItemData["itemType"]))
		result.Items = append(result.Items, Loot{ItemID: drop.TemplateID, Kind: kind, Count: drop.StackCount, Quality: drop.Quality})
	}
	return result
}
