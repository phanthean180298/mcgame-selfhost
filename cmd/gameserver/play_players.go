// What the browser gateway reads about one player: stats, skills, bag and the running battle.
package main

import (
	"context"
	"sort"
	"strconv"

	appbattle "mcgame-server/internal/application/battle"
	appchar "mcgame-server/internal/application/character"
	appcombat "mcgame-server/internal/application/combat"
	appitem "mcgame-server/internal/application/item"
	appskill "mcgame-server/internal/application/skill"
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/play"
)

const battleSkillKind = 1

type playPlayers struct {
	characters *appchar.Service
	items      *appitem.Service
	skills     *appskill.Service
	battles    *appcombat.Service
	clock      *appbattle.Service
	data       *gamedata.Manager
	info       *appcombat.GamedataSkillAdapter
}

func newPlayPlayers(characters *appchar.Service, items *appitem.Service, skills *appskill.Service, battles *appcombat.Service, clock *appbattle.Service, data *gamedata.Manager) *playPlayers {
	return &playPlayers{characters: characters, items: items, skills: skills, battles: battles, clock: clock, data: data, info: appcombat.NewGamedataSkillAdapter(data)}
}

func (p *playPlayers) State(ctx context.Context, characterID int64) (play.SelfState, error) {
	char, err := p.characters.GetByID(ctx, characterID)
	if err != nil {
		return play.SelfState{}, err
	}
	props := p.characters.BuildViewPropertiesWithEquipment(char, p.items.AggregateEquipmentStats(ctx, characterID))
	stat := func(name string) int {
		value, _ := props[name].(int)
		return value
	}
	return play.SelfState{
		Level: char.Level, Exp: char.Experience, ExpToNext: char.ExperienceForLevel(char.Level + 1),
		HP: min(char.CurrentHP, stat("hpMax")), HPMax: stat("hpMax"), MP: min(char.CurrentMP, stat("mpMax")), MPMax: stat("mpMax"),
		Attack: stat("finalAttack"), Defense: stat("finalDefence"), MagicAttack: stat("finalMAttack"), MagicDefense: stat("finalMDefence"),
		Money: char.Money, MoneyBound: char.MoneyBind, Gold: char.Gold, GoldBound: char.GoldBind,
	}, nil
}

func (p *playPlayers) Skills(ctx context.Context, characterID int64) ([]play.Skill, error) {
	learned, err := p.skills.GetAllSkills(ctx, characterID)
	if err != nil {
		return nil, err
	}
	result := []play.Skill{}
	for _, known := range learned {
		template := p.data.GetSkill(known.SkillID)
		if template == nil || int(template.Kind) != battleSkillKind {
			continue
		}
		info := p.info.GetSkillInfo(known.SkillID)
		result = append(result, play.Skill{ID: known.SkillID, Level: known.Level, MPCost: info.Template.MPCost, Target: skillTarget(info.CombatTarget)})
	}
	sort.Slice(result, func(i, j int) bool { return result[i].ID < result[j].ID })
	return result, nil
}

func skillTarget(target combat.TargetType) string {
	switch target {
	case combat.TargetEnemy, combat.TargetEnemyPlayer, combat.TargetEnemyCreature, combat.TargetEnemyNoBoss, combat.TargetRandomEnemy:
		return play.TargetEnemy
	case combat.TargetAllEnemy:
		return play.TargetAllEnemies
	case combat.TargetTeam, combat.TargetTeamPlayer, combat.TargetTeamPet, combat.TargetRandomTeam:
		return play.TargetAlly
	case combat.TargetAllTeam:
		return play.TargetAllAllies
	case combat.TargetSelf, combat.TargetSelfPlayer:
		return play.TargetSelf
	default:
		return play.TargetOther
	}
}

func (p *playPlayers) Bag(ctx context.Context, characterID int64) ([]play.BagItem, error) {
	items, err := p.items.GetAllItems(ctx, characterID)
	if err != nil {
		return nil, err
	}
	char, err := p.characters.GetByID(ctx, characterID)
	if err != nil {
		return nil, err
	}
	places := map[item.SlotType]string{
		item.SlotTypeBag: play.PlaceBag, item.SlotTypeEquipped: play.PlaceWorn,
		item.SlotTypeQuestBag: play.PlaceQuest, item.SlotTypePetItemBag: play.PlacePet,
	}
	result := []play.BagItem{}
	for _, it := range items {
		place, shown := places[it.SlotType]
		if !shown {
			continue
		}
		hp, mp := 0, 0
		if it.IsConsumable() {
			hp, mp = appitem.HealAmounts(it.TemplateID, char.Level)
		}
		result = append(result, play.BagItem{
			ID: strconv.FormatInt(it.ID, 10), ItemID: it.TemplateID, Kind: play.ItemKind(int(it.ItemType)), Place: place,
			Slot: it.SlotIndex, Count: it.StackCount, Quality: it.ColorCode, Bound: it.IsBound,
			UsableInBattle: hp > 0 || mp > 0, HealsHP: hp, HealsMP: mp,
		})
	}
	sort.Slice(result, func(i, j int) bool {
		if result[i].Place != result[j].Place {
			return result[i].Place < result[j].Place
		}
		return result[i].Slot < result[j].Slot
	})
	return result, nil
}

func (p *playPlayers) Battle(characterID string) *combat.Battle {
	id, err := strconv.ParseInt(characterID, 10, 64)
	if err != nil {
		return nil
	}
	battle, err := p.battles.GetPlayerBattle(id)
	if err != nil || battle == nil || !battle.IsActive() {
		return nil
	}
	return battle
}

func (p *playPlayers) Rejoin(conn *rtmp.Connection, characterID string) *combat.Battle {
	battle := p.Battle(characterID)
	if battle == nil {
		return nil
	}
	conn.SetBattleID(battle.ID)
	battle.AddWatcher(conn)
	p.clock.SetTurnDeadline(battle.ID, characterID, conn)
	return battle
}
