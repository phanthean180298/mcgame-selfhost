// Open-sourced by BaoLT

package combat

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/combat"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (s *Service) StartPVPBattle(ctx context.Context, attackerID, targetID int64, mapID, channelID int) (*combat.Battle, error) {
	if attackerID == 0 || targetID == 0 || attackerID == targetID {
		return nil, pkgerrors.ErrInvalidArgs
	}

	if err := s.allStanding(ctx, attackerID, targetID); err != nil {
		return nil, err
	}
	for _, charID := range []int64{attackerID, targetID} {
		existing, _ := s.battleRepo.GetByParticipant(fmt.Sprintf("%d", charID))
		if existing != nil && existing.IsActive() {
			if !s.resolveDefeatedPlayerBattle(ctx, charID, existing) {
				return nil, pkgerrors.ErrInBattle
			}
		}
	}

	battle := combat.NewBattle(combat.BattleTypePVP, mapID)
	battle.ChannelID = channelID

	attackerChar, err := s.buildPlayerParticipant(ctx, attackerID, combat.PosPlayerCharCenter.ToInt())
	if err != nil {
		return nil, err
	}
	battle.AddParticipant(attackerChar)
	s.addPetParticipant(ctx, battle, attackerID, combat.PosPlayerPetCenter.ToInt())

	targetChar, err := s.buildPlayerParticipant(ctx, targetID, combat.PosEnemyCharCenter.ToInt())
	if err != nil {
		return nil, err
	}
	targetChar.Side = combat.SideEnemy
	battle.AddParticipant(targetChar)

	if targetPet, _ := s.getBattlePet(ctx, targetID); targetPet != nil {
		targetPetParticipant := s.buildPetParticipantFromPet(targetPet, targetID, combat.PosEnemyPetCenter.ToInt())
		if targetPetParticipant != nil {
			targetPetParticipant.Side = combat.SideEnemy
			battle.AddParticipant(targetPetParticipant)
		}
	}

	battle.Start()
	s.initBattleFieldID(ctx, battle, attackerID)

	if err := s.battleRepo.Store(battle); err != nil {
		return nil, err
	}

	s.logger.Info("PVP battle started",
		zap.String("battle_id", battle.ID),
		zap.String("battle_field_id", battle.BattleFieldID),
		zap.Int64("attacker", attackerID),
		zap.Int64("target", targetID),
		zap.Int("map_id", mapID))

	return battle, nil
}

func (s *Service) StartTeamPVPBattle(ctx context.Context, left, right []int64, mapID, channelID int) (*combat.Battle, error) {
	playerSpots := []combat.BattlePosition{combat.PosPlayerCharCenter, combat.PosPlayerCharLeft1, combat.PosPlayerCharRight1}
	playerPets := []combat.BattlePosition{combat.PosPlayerPetCenter, combat.PosPlayerPetLeft1, combat.PosPlayerPetRight1}
	enemySpots := []combat.BattlePosition{combat.PosEnemyCharCenter, combat.PosEnemyCharLeft1, combat.PosEnemyCharRight1}
	enemyPets := []combat.BattlePosition{combat.PosEnemyPetCenter, combat.PosEnemyPetLeft1, combat.PosEnemyPetRight1}
	if len(left) == 0 || len(right) == 0 || len(left) > len(playerSpots) || len(right) > len(enemySpots) {
		return nil, pkgerrors.ErrInvalidArgs
	}
	everyone := append(append([]int64{}, left...), right...)
	if err := s.allStanding(ctx, everyone...); err != nil {
		return nil, err
	}
	for _, charID := range everyone {
		existing, _ := s.battleRepo.GetByParticipant(fmt.Sprintf("%d", charID))
		if existing != nil && existing.IsActive() && !s.resolveDefeatedPlayerBattle(ctx, charID, existing) {
			return nil, pkgerrors.ErrInBattle
		}
	}
	battle := combat.NewBattle(combat.BattleTypePVP, mapID)
	battle.ChannelID = channelID
	addTeam := func(team []int64, side combat.Side, spots, pets []combat.BattlePosition) error {
		for i, charID := range team {
			fighter, err := s.buildPlayerParticipant(ctx, charID, spots[i].ToInt())
			if err != nil {
				return err
			}
			fighter.Side = side
			battle.AddParticipant(fighter)
			pet, _ := s.getBattlePet(ctx, charID)
			if pet == nil {
				continue
			}
			if companion := s.buildPetParticipantFromPet(pet, charID, pets[i].ToInt()); companion != nil {
				companion.Side = side
				battle.AddParticipant(companion)
			}
		}
		return nil
	}
	if err := addTeam(left, combat.SidePlayer, playerSpots, playerPets); err != nil {
		return nil, err
	}
	if err := addTeam(right, combat.SideEnemy, enemySpots, enemyPets); err != nil {
		return nil, err
	}
	battle.Start()
	s.initBattleFieldID(ctx, battle, left[0])
	if err := s.battleRepo.Store(battle); err != nil {
		return nil, err
	}
	s.logger.Info("team PVP battle started", zap.String("battle_id", battle.ID), zap.Int64s("left", left), zap.Int64s("right", right))
	return battle, nil
}
