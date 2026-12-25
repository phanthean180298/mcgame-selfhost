// Couple skills work on the married partner only, as the original client asks before it lets the player
// choose a target. The skill that revives needs the partner to have fallen, the other needs them alive.
package combat

func (tp *TurnProcessor) partnerTarget(actor *Participant, targetID string, info *SkillInfo) *Participant {
	if !info.OnlyPartner || actor.PartnerID <= 0 {
		return nil
	}
	isPartner := func(p *Participant) bool {
		return p.EntityType == ParticipantTypeCharacter && p.EntityID == actor.PartnerID && p.Side == actor.Side
	}
	target := chooseTargetCandidate(tp.battle.GetParticipant(targetID), participantByPositionString(tp.battle, targetID), isPartner, false)
	if target == nil {
		return nil
	}
	revives := info.Rule != nil && info.Rule.Revive
	if target.IsAlive == revives {
		return nil
	}
	return target
}
