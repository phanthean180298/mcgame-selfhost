// Taunt (states 110 and 130 of the original). The state says that its holder is out of control, and every taunting
// skill that it strikes at the caster, so whatever was ordered becomes a plain blow at the taunter. While the
// taunter has fallen or is out of reach, only skills stay shut. No state
// holds back who flees (flee.go).
package combat

func (tp *TurnProcessor) taunterOf(actor *Participant) *Participant {
	id := tp.statusManager.tauntedBy(actor.ID)
	if id == "" {
		return nil
	}
	taunter := tp.battle.GetParticipant(id)
	if taunter == nil || !taunter.IsAlive || taunter.isBound() || taunter.Side == actor.Side {
		return nil
	}
	return taunter
}

func (tp *TurnProcessor) underTaunt(actor *Participant, cmd *BattleCommand) *BattleCommand {
	taunter := tp.taunterOf(actor)
	if taunter == nil || cmd.ActionType == ClientActionEscape {
		return cmd
	}
	delete(tp.defendingIDs, actor.ID)
	return &BattleCommand{ActorID: actor.ID, TargetID: taunter.ID, ActionType: ClientActionAttack}
}

func (tp *TurnProcessor) meantForFriends(actor *Participant, cmd *BattleCommand) bool {
	if actor.EntityType != ParticipantTypeCreature {
		return false
	}
	chosen := tp.battle.GetParticipant(cmd.TargetID)
	return chosen != nil && chosen.Side == actor.Side
}
