// Open-sourced by BaoLT

package combat

import (
	"fmt"
	"slices"
	"testing"
)

func TestTargetResolverResolveTargets_UsesSelectedBattlePosition(t *testing.T) {
	battle := NewBattle(BattleTypePVE, 20)

	actor := NewParticipant("1", "player", SidePlayer, false)
	actor.Position = 10
	actor.IsAlive = true
	battle.AddParticipant(actor)

	targetZero := NewParticipant("2", "enemy-zero", SideEnemy, true)
	targetZero.Position = 0
	targetZero.IsAlive = true
	battle.AddParticipant(targetZero)

	targetTwo := NewParticipant("3", "enemy-two", SideEnemy, true)
	targetTwo.Position = 2
	targetTwo.IsAlive = true
	battle.AddParticipant(targetTwo)

	resolver := NewTargetResolver(battle)

	targets := resolver.ResolveTargets(actor, "0", TargetEnemy, AreaNone, 1)
	if len(targets) != 1 {
		t.Fatalf("len(targets) = %d, want 1", len(targets))
	}
	if targets[0].Position != 0 {
		t.Fatalf("targets[0].Position = %d, want 0", targets[0].Position)
	}
}

func TestTargetResolverResolveTargets_FallsBackToAliveEnemyWhenSelectedEnemyIsDeadAndIDCollidesWithAlly(t *testing.T) {
	battle := NewBattle(BattleTypePVE, 20)

	actor := NewParticipant("1", "player", SidePlayer, false)
	actor.Position = 10
	actor.IsAlive = true
	battle.AddParticipant(actor)

	ally := NewParticipant("2", "ally", SidePlayer, false)
	ally.Position = 11
	ally.IsAlive = true
	battle.AddParticipant(ally)

	deadEnemy := NewParticipant("npc_2", "enemy-dead", SideEnemy, true)
	deadEnemy.Position = 2
	deadEnemy.IsAlive = false
	battle.AddParticipant(deadEnemy)

	aliveEnemy := NewParticipant("npc_0", "enemy-alive", SideEnemy, true)
	aliveEnemy.Position = 0
	aliveEnemy.IsAlive = true
	battle.AddParticipant(aliveEnemy)

	resolver := NewTargetResolver(battle)

	targets := resolver.ResolveTargets(actor, "2", TargetEnemy, AreaNone, 1)
	if len(targets) != 1 {
		t.Fatalf("len(targets) = %d, want 1", len(targets))
	}
	if targets[0].ID == ally.ID {
		t.Fatalf("targets[0] = ally %q, want enemy", ally.ID)
	}
	if targets[0].Side != SideEnemy {
		t.Fatalf("targets[0].Side = %v, want SideEnemy", targets[0].Side)
	}
	if !targets[0].IsAlive {
		t.Fatalf("targets[0].IsAlive = false, want alive enemy")
	}
}

func TestTargetResolverResolveTargets_DeadTargetFallsBackToLowestAlivePosition(t *testing.T) {
	battle := NewBattle(BattleTypePVE, 20)

	actor := NewParticipant("actor", "player", SidePlayer, false)
	actor.Position = 10
	actor.IsAlive = true
	battle.AddParticipant(actor)

	deadEnemy := NewParticipant("npc_dead", "enemy-dead", SideEnemy, true)
	deadEnemy.Position = 2
	deadEnemy.IsAlive = false
	battle.AddParticipant(deadEnemy)

	enemyHigh := NewParticipant("npc_high", "enemy-high", SideEnemy, true)
	enemyHigh.Position = 4
	enemyHigh.IsAlive = true
	battle.AddParticipant(enemyHigh)

	enemyLow := NewParticipant("npc_low", "enemy-low", SideEnemy, true)
	enemyLow.Position = 1
	enemyLow.IsAlive = true
	battle.AddParticipant(enemyLow)

	resolver := NewTargetResolver(battle)

	targets := resolver.ResolveTargets(actor, "2", TargetEnemy, AreaNone, 1)
	if len(targets) != 1 {
		t.Fatalf("len(targets) = %d, want 1", len(targets))
	}
	if targets[0].Position != 1 {
		t.Fatalf("targets[0].Position = %d, want 1 (lowest alive enemy position)", targets[0].Position)
	}
}

func TestTargetResolverResolveTargets_PrefersTargetSideWhenIDCollidesWithPosition(t *testing.T) {
	battle := NewBattle(BattleTypePVE, 20)

	actor := NewParticipant("1", "player", SidePlayer, false)
	actor.Position = 10
	actor.IsAlive = true
	battle.AddParticipant(actor)

	ally := NewParticipant("2", "ally", SidePlayer, false)
	ally.Position = 11
	ally.IsAlive = true
	battle.AddParticipant(ally)

	enemy := NewParticipant("56", "enemy-two", SideEnemy, true)
	enemy.Position = 2
	enemy.IsAlive = true
	battle.AddParticipant(enemy)

	resolver := NewTargetResolver(battle)

	targets := resolver.ResolveTargets(actor, "2", TargetEnemy, AreaNone, 1)
	if len(targets) != 1 {
		t.Fatalf("len(targets) = %d, want 1", len(targets))
	}
	if targets[0].ID != "56" {
		t.Fatalf("targets[0].ID = %q, want %q", targets[0].ID, "56")
	}
	if targets[0].Position != 2 {
		t.Fatalf("targets[0].Position = %d, want 2", targets[0].Position)
	}
}

func TestTargetResolverResolveTargets_HorizontalAreaUsesBattleGridLayout(t *testing.T) {
	battle := NewBattle(BattleTypePVE, 20)

	actor := NewParticipant("1", "player", SidePlayer, false)
	actor.Position = 10
	actor.IsAlive = true
	battle.AddParticipant(actor)

	center := NewParticipant("2", "enemy-center", SideEnemy, true)
	center.Position = 0
	center.IsAlive = true
	battle.AddParticipant(center)

	sameRowNeighbor := NewParticipant("3", "enemy-left", SideEnemy, true)
	sameRowNeighbor.Position = 2
	sameRowNeighbor.IsAlive = true
	battle.AddParticipant(sameRowNeighbor)

	otherRow := NewParticipant("4", "enemy-pet", SideEnemy, true)
	otherRow.Position = 5
	otherRow.IsAlive = true
	battle.AddParticipant(otherRow)

	resolver := NewTargetResolver(battle)

	targets := resolver.ResolveTargets(actor, "0", TargetEnemy, AreaHorizontal, 2)
	if len(targets) != 2 {
		t.Fatalf("len(targets) = %d, want 2", len(targets))
	}
	if targets[0].Position != 0 {
		t.Fatalf("targets[0].Position = %d, want 0", targets[0].Position)
	}
	if targets[1].Position != 2 {
		t.Fatalf("targets[1].Position = %d, want 2", targets[1].Position)
	}
}

func TestTargetResolverResolveTargets_TargetEnemyCreatureExcludesEnemyPlayer(t *testing.T) {
	battle := NewBattle(BattleTypePVE, 20)

	actor := NewParticipant("1", "player", SidePlayer, false)
	actor.Position = 10
	actor.EntityType = ParticipantTypeCharacter
	actor.IsAlive = true
	battle.AddParticipant(actor)

	enemyPlayer := NewParticipant("2", "enemy-player", SideEnemy, false)
	enemyPlayer.Position = 0
	enemyPlayer.EntityType = ParticipantTypeCharacter
	enemyPlayer.IsAlive = true
	battle.AddParticipant(enemyPlayer)

	enemyCreature := NewParticipant("3", "enemy-creature", SideEnemy, true)
	enemyCreature.Position = 2
	enemyCreature.EntityType = ParticipantTypeCreature
	enemyCreature.IsAlive = true
	battle.AddParticipant(enemyCreature)

	resolver := NewTargetResolver(battle)

	targets := resolver.ResolveTargets(actor, enemyPlayer.ID, TargetEnemyCreature, AreaNone, 1)
	if len(targets) != 1 {
		t.Fatalf("len(targets) = %d, want 1", len(targets))
	}
	if targets[0].ID != enemyCreature.ID {
		t.Fatalf("targets[0].ID = %q, want %q", targets[0].ID, enemyCreature.ID)
	}
}

func TestTargetResolverResolveTargets_TargetPlayerAllowsEnemyCharacter(t *testing.T) {
	battle := NewBattle(BattleTypePVE, 20)

	actor := NewParticipant("1", "player", SidePlayer, false)
	actor.Position = 10
	actor.EntityType = ParticipantTypeCharacter
	actor.IsAlive = true
	battle.AddParticipant(actor)

	enemyPlayer := NewParticipant("2", "enemy-player", SideEnemy, false)
	enemyPlayer.Position = 0
	enemyPlayer.EntityType = ParticipantTypeCharacter
	enemyPlayer.IsAlive = true
	battle.AddParticipant(enemyPlayer)

	resolver := NewTargetResolver(battle)

	targets := resolver.ResolveTargets(actor, enemyPlayer.ID, TargetPlayer, AreaNone, 1)
	if len(targets) != 1 {
		t.Fatalf("len(targets) = %d, want 1", len(targets))
	}
	if targets[0].ID != enemyPlayer.ID {
		t.Fatalf("targets[0].ID = %q, want %q", targets[0].ID, enemyPlayer.ID)
	}
}

func TestTargetResolverResolveTargets_VerticalAreaCapsBeforeKeepingClickedTarget(t *testing.T) {
	battle := NewBattle(BattleTypePVE, 20)

	actor := NewParticipant("1", "player", SidePlayer, false)
	actor.Position = 10
	actor.EntityType = ParticipantTypeCharacter
	actor.IsAlive = true
	battle.AddParticipant(actor)

	clickedTarget := NewParticipant("2", "enemy-center", SideEnemy, true)
	clickedTarget.Position = 0
	clickedTarget.EntityType = ParticipantTypeCreature
	clickedTarget.IsAlive = true
	battle.AddParticipant(clickedTarget)

	verticalNeighbor := NewParticipant("3", "enemy-front", SideEnemy, true)
	verticalNeighbor.Position = 5
	verticalNeighbor.EntityType = ParticipantTypeCreature
	verticalNeighbor.IsAlive = true
	battle.AddParticipant(verticalNeighbor)

	resolver := NewTargetResolver(battle)

	targets := resolver.ResolveTargets(actor, clickedTarget.ID, TargetEnemy, AreaVertical, 1)
	if len(targets) != 1 {
		t.Fatalf("len(targets) = %d, want 1", len(targets))
	}
	if targets[0].ID != verticalNeighbor.ID {
		t.Fatalf("targets[0].ID = %q, want %q", targets[0].ID, verticalNeighbor.ID)
	}
}

func TestTargetResolverResolveTargets_RandomAreaAlwaysHoldsTheChosenOne(t *testing.T) {
	battle := NewBattle(BattleTypePVE, 20)
	actor := NewParticipant("1", "player", SidePlayer, false)
	actor.Position, actor.IsAlive = 10, true
	battle.AddParticipant(actor)
	for _, position := range []int{9, 3, 0, 5, 1, 7} {
		enemy := NewParticipant("npc_"+string(rune('0'+position)), "enemy", SideEnemy, true)
		enemy.Position, enemy.IsAlive = position, position != 0
		battle.AddParticipant(enemy)
	}

	targets := NewTargetResolver(battle).ResolveTargets(actor, "9", TargetEnemy, AreaRandom, 3)

	places := []int{}
	for _, target := range targets {
		places = append(places, target.Position)
	}
	if len(places) != 3 || places[0] != 1 || places[1] != 3 || places[2] != 9 {
		t.Fatalf("places = %v, want [1 3 9]", places)
	}
}

func TestTargetResolverResolveTargets_ShapesPassOverEmptyAndFallenPlaces(t *testing.T) {
	for _, one := range []struct {
		name    string
		places  []int
		dead    []int
		aimedAt int
		area    AreaType
		size    int
		want    []int
	}{
		{"back row, one empty place", []int{1, 2}, nil, 1, AreaHorizontal, 2, []int{1, 2}},
		{"back row, from the other end", []int{1, 2}, nil, 2, AreaHorizontal, 2, []int{2, 1}},
		{"back row, three empty places", []int{3, 4}, nil, 4, AreaHorizontal, 2, []int{4, 3}},
		{"front row, one empty place", []int{6, 7}, nil, 7, AreaHorizontal, 2, []int{7, 6}},
		{"row, a fallen one between", []int{0, 1, 2}, []int{0}, 1, AreaHorizontal, 2, []int{1, 2}},
		{"row ends with its last one", []int{0, 1, 2, 5, 6, 7}, []int{0, 2}, 1, AreaHorizontal, 3, []int{1}},
		{"column takes nobody else", []int{0, 1, 2, 3, 4, 5, 6, 7, 8, 9}, []int{1}, 6, AreaVertical, 2, []int{6}},
		{"full cross", []int{0, 1, 2, 3, 4, 5, 6, 7, 8, 9}, nil, 5, AreaCross, 4, []int{0, 7, 6, 5}},
		{"cross, neighbour fallen", []int{0, 1, 2, 3, 4, 5, 6, 7, 8, 9}, []int{7}, 5, AreaCross, 4, []int{0, 6, 5, 2}},
		{"cross, the one before fallen", []int{0, 1, 2, 3, 4, 5, 6, 7, 8, 9}, []int{5}, 0, AreaCross, 4, []int{2, 1, 0, 7}},
		{"cross, few left", []int{1, 2, 9}, nil, 2, AreaCross, 4, []int{2, 9, 1}},
		{"cross at the edge", []int{3, 4, 6}, nil, 4, AreaCross, 4, []int{4, 6, 3}},
	} {
		t.Run(one.name, func(t *testing.T) {
			battle := NewBattle(BattleTypePVE, 20)
			actor := NewParticipant("actor", "actor", SidePlayer, false)
			actor.Position, actor.IsAlive = 10, true
			battle.AddParticipant(actor)
			for _, place := range one.places {
				enemy := NewParticipant(fmt.Sprintf("enemy_%d", place), "enemy", SideEnemy, true)
				enemy.Position, enemy.EntityType, enemy.IsAlive = place, ParticipantTypeCreature, !slices.Contains(one.dead, place)
				battle.AddParticipant(enemy)
			}

			targets := NewTargetResolver(battle).ResolveTargets(actor, fmt.Sprintf("enemy_%d", one.aimedAt), TargetEnemy, one.area, one.size)

			got := make([]int, 0, len(targets))
			for _, target := range targets {
				got = append(got, target.Position)
			}
			if !slices.Equal(got, one.want) {
				t.Fatalf("places = %v, want %v", got, one.want)
			}
		})
	}
}
