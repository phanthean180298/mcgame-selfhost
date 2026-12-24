// Turns a running battle into events. It reads the battle itself and not the animation list the
// game sends, so the browser gets what happened and decides alone how that looks.
package play

import (
	"slices"
	"strings"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/item"
)

func ItemKind(kind int) string {
	switch item.ItemType(kind) {
	case item.ItemTypeEquipment:
		return ItemEquipment
	case item.ItemTypeMaterial:
		return ItemMaterial
	case item.ItemTypeQuest:
		return ItemQuest
	default:
		return ItemConsumable
	}
}

func (v *view) battleStarted(battle *combat.Battle, resumed bool) []event {
	if battle == nil {
		return nil
	}
	now := battle.Snapshot(0)
	v.battle, v.seen = battle, len(now.Actions)
	started := BattleStarted{Resumed: resumed, Round: now.Round, TurnSeconds: combat.TurnTimeout, Fighters: v.fighters(now)}
	for _, p := range now.Participants {
		if p.ID == v.selfID {
			started.OwnPlace = p.Position
		}
	}
	return []event{{"battle.started", started}}
}

func (v *view) battleRound() []event {
	if v.battle == nil {
		return nil
	}
	now := v.battle.Snapshot(v.seen)
	if len(now.Actions) == 0 {
		return nil
	}
	v.seen += len(now.Actions)
	v.bagStale = v.bagStale || slices.ContainsFunc(now.Actions, v.tookFromBag)
	round := BattleRound{Round: now.Actions[0].Round, Steps: v.steps(now.Actions), Ended: now.Ended}
	round.Fighters = v.fighters(now)
	if now.Ended {
		round.Outcome = v.outcome(now)
	}
	return []event{{"battle.round", round}}
}

func (v *view) tookFromBag(a combat.BattleAction) bool {
	owner, _, _ := strings.Cut(a.ActorID, "_")
	return a.ActionType == combat.ActionTypeItem && owner == v.selfID
}

func (v *view) outcome(now combat.BattleSnapshot) string {
	switch {
	case now.PlayerFled:
		return OutcomeEscaped
	case now.Winner == v.side(now):
		return OutcomeWon
	default:
		return OutcomeLost
	}
}

func (v *view) side(now combat.BattleSnapshot) combat.Side {
	for _, p := range now.Participants {
		if p.ID == v.selfID {
			return p.Side
		}
	}
	return combat.SidePlayer
}

func (v *view) fighters(now combat.BattleSnapshot) []Fighter {
	own := v.side(now)
	v.hp = map[int]int{}
	result := make([]Fighter, 0, len(now.Participants))
	for _, p := range now.Participants {
		f := Fighter{
			Place: p.Position, Side: SideEnemy, Boss: p.BossFlag > 0, Level: p.Level,
			HP: max(0, p.CurrentHP), HPMax: p.MaxHP, MP: max(0, p.CurrentMP), MPMax: p.MaxMP,
		}
		if p.Side == own {
			f.Side = SideAlly
		}
		switch p.EntityType {
		case combat.ParticipantTypeCharacter:
			f.Kind, f.ActorID, f.Name = FighterPlayer, p.ID, p.Name
		case combat.ParticipantTypePet:
			f.Kind, f.OwnerID = FighterPet, text(p.OwnerID)
		default:
			f.Kind, f.MonsterID = FighterMonster, int(p.EntityID)
		}
		v.hp[f.Place] = f.HP
		result = append(result, f)
	}
	slices.SortFunc(result, func(a, b Fighter) int { return a.Place - b.Place })
	return result
}

func (v *view) steps(actions []combat.BattleAction) []Step {
	steps := []Step{}
	for _, a := range actions {
		if a.ActionType == combat.ActionTypeDefended && len(steps) > 0 {
			steps[len(steps)-1].Blocked = true
			continue
		}
		if step, shown := v.step(a); shown {
			steps = append(steps, step)
		}
	}
	return steps
}

func (v *view) step(a combat.BattleAction) (Step, bool) {
	step := Step{Place: a.ActorPosition, Target: a.TargetPosition}
	if a.TargetID == "" {
		step.Target = -1
	}
	switch a.ActionType {
	case combat.ActionTypeAttack, combat.ActionTypeSkill:
		step.Kind = StepAttack
		if a.ActionType == combat.ActionTypeSkill {
			step.Kind, step.SkillID = StepSkill, a.SkillID
		}
		step.Critical, step.Missed = a.IsCritical, a.IsMiss
		if a.Damage < 0 {
			step.Kind = StepHeal
		}
		if !a.IsMiss {
			step.Amount = max(a.Damage, -a.Damage)
			v.hp[step.Target] = max(0, a.TargetNewHP)
		}
	case combat.ActionTypeItem:
		step.Kind, step.Amount, step.Missed = StepItem, -a.Damage, a.TargetNewHP == 0
		if !step.Missed {
			v.hp[step.Target] = a.TargetNewHP
		}
	case combat.ActionTypeDefend:
		step.Kind = StepDefend
	case combat.ActionTypeFlee:
		step.Kind = StepEscape
	case combat.ActionTypeDie:
		step.Kind, step.Target = StepDefeated, step.Place
		v.hp[step.Place] = 0
	case combat.ActionTypeAuto:
		if a.Damage < 0 {
			step.Kind, step.Target, step.Amount = StepHeal, step.Place, -a.Damage
			v.hp[step.Place] = a.TargetNewHP
			break
		}
		if !slices.Contains(a.Effects, "dot") {
			return Step{}, false
		}
		step.Kind, step.Target, step.Amount = StepEffect, step.Place, a.Damage
		v.hp[step.Place] = max(0, v.hp[step.Place]-a.Damage)
	default:
		return Step{}, false
	}
	step.TargetHP = v.hp[step.Target]
	return step, true
}
