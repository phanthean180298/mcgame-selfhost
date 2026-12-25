// The order "Vị trí" of the command column: master and pet trade places, so one goes to the front row and the other to
// the back. The client sends no target with it and plays behaviour 14000 by swapping the two fighters named in it
// (BattleStage.swapView), which fails on an empty cell. Without a living partner the order therefore only spends the turn.
package combat

const (
	behaviorSwapPlace = 14000
	rowLength         = 5
)

func FacingCell(position int) int {
	if position/rowLength%2 == 0 {
		return position + rowLength
	}
	return position - rowLength
}

func (b *Battle) swapPlaces(first, second *Participant) {
	b.mu.Lock()
	defer b.mu.Unlock()
	first.Position, second.Position = second.Position, first.Position
}

func (tp *TurnProcessor) executeSwapPlace(actor *Participant) []*BattleAction {
	partner := tp.companionOf(actor)
	if partner == nil {
		return buildPetNoopAction(tp.battle.CurrentRound, actor)
	}
	action := &BattleAction{
		Round:          tp.battle.CurrentRound,
		ActorID:        actor.ID,
		ActorPosition:  actor.Position,
		TargetID:       partner.ID,
		TargetPosition: partner.Position,
		ActionType:     ActionTypeAuto,
		BehaviorID:     behaviorSwapPlace,
	}
	tp.battle.swapPlaces(actor, partner)
	return []*BattleAction{action}
}
