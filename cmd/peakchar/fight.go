// Fights the great bosses with the peak characters: the server's own combat service builds the fighters and its turn
// processor plays every round, without the network. A fight is never settled, so nothing is paid and no life is saved.
// The characters choose the way a sensible player does: raise the dead, heal below the limit, else the strongest blow, at a healer first.
// Phá Toái is left out: its text says it does nothing to a target that neither defends nor has a debuff. The server ends
// a fight at round 30 as a loss; the round counter is turned back here, so both "won by round 30" and the rounds a win
// really takes are known. Each fight is repeated because misses, blows and pierced defences are rolled.
package main

import (
	"cmp"
	"context"
	"fmt"
	"slices"
	"strings"

	appcombat "mcgame-server/internal/application/combat"
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/persistence/postgres"

	"go.uber.org/zap"
)

const (
	roundLimit   = 400
	serverLimit  = combat.MaxRounds
	repeats      = 10
	healBelow    = 0.55
	fightMap     = 200
	kindPassive  = 11
	skillPhaToai = 1715
)

type fighterSkill struct {
	id   int
	info *combat.SkillInfo
}

type arena struct {
	w       *world
	service *appcombat.Service
	rules   combat.SkillGetter
	known   map[string][]fighterSkill
	blows   map[string]*tally
}

type tally struct {
	hits, misses, crits, total, best int
	skills                           map[string]int
}

func (w *world) newArena() *arena {
	log := zap.NewNop()
	service := appcombat.NewService(postgres.NewInMemoryBattleRepository(), nil, postgres.NewSkillRepository(w.db), w.characters, postgres.NewNPCRepository(w.db), w.petRepo, log)
	service.SetGameDataManager(w.data)
	service.SetEquipmentStatsProvider(w.items)
	service.SetItemService(w.items)
	service.SetPetService(w.pets)
	service.SetRoundBuffProvider(w.bonuses)
	return &arena{w: w, service: service, rules: appcombat.NewGamedataSkillAdapter(w.data)}
}

func (a *arena) learn(ctx context.Context, battle *combat.Battle) error {
	a.known, a.blows = map[string][]fighterSkill{}, map[string]*tally{}
	for _, p := range battle.Participants {
		a.blows[p.ID] = &tally{skills: map[string]int{}}
		p.CurrentHP, p.CurrentMP = p.MaxHP, p.MaxMP
		var ids []int
		switch p.EntityType {
		case combat.ParticipantTypeCharacter:
			learned, err := a.w.skills.GetAllSkills(ctx, p.EntityID)
			if err != nil {
				return err
			}
			for _, entry := range learned {
				ids = append(ids, entry.SkillID)
			}
		case combat.ParticipantTypePet:
			pet, err := a.w.pets.GetPetDetail(ctx, p.OwnerID, p.EntityID)
			if err != nil {
				return err
			}
			for slot := 1; slot <= petSlots; slot++ {
				if usable, ok := a.w.pets.UsablePetSkill(pet, pet.SkillSlotValue(slot)); ok {
					ids = append(ids, usable)
				}
			}
		}
		for _, id := range ids {
			if info := a.rules.GetSkillInfo(id); info != nil && info.Template != nil && info.Rule != nil && id != skillPhaToai && int(a.w.data.GetSkill(id).Type) != kindPassive {
				a.known[p.ID] = append(a.known[p.ID], fighterSkill{id, info})
			}
		}
	}
	return nil
}

func (a *arena) choose(battle *combat.Battle, p *combat.Participant) *combat.BattleCommand {
	enemies, friends := battle.GetAliveParticipants(combat.SideEnemy-p.Side), battle.GetAliveParticipants(p.Side)
	target := slices.MinFunc(enemies, func(x, y *combat.Participant) int {
		return cmp.Or(int(bit(a.mends(y))-bit(a.mends(x))), x.CurrentHP-y.CurrentHP)
	})
	weakest := slices.MinFunc(friends, func(x, y *combat.Participant) int {
		return int(1000*share(x)) - int(1000*share(y))
	})
	if p.EntityType == combat.ParticipantTypeCharacter {
		for _, dead := range battle.Participants {
			if dead.Side == p.Side && !dead.IsAlive {
				if s := a.pick(p, func(s fighterSkill) float64 { return bit(s.info.Rule.Revive) }); s != 0 {
					return use(p, dead, s)
				}
			}
		}
		if share(weakest) < healBelow {
			heal := func(s fighterSkill) float64 {
				if s.info.Rule.Revive {
					return 0
				}
				return (s.info.Rule.HealPower + s.info.Rule.HealHP) * float64(min(max(s.info.AreaSize, 1), len(friends)))
			}
			if s := a.pick(p, heal); s != 0 {
				return use(p, weakest, s)
			}
		}
	}
	blow := func(s fighterSkill) float64 {
		if !s.info.Rule.Hurts() || s.info.Rule.Sacrifice || s.info.Rule.CostHP > 0 || s.info.Support {
			return 0
		}
		return s.info.Rule.MaxRate * float64(min(max(s.info.AreaSize, 1), len(enemies)))
	}
	if s := a.pick(p, blow); s != 0 {
		return use(p, target, s)
	}
	return &combat.BattleCommand{ActorID: p.ID, TargetID: target.ID, ActionType: combat.ClientActionAttack}
}

func (a *arena) mends(p *combat.Participant) bool {
	if p.EntityType != combat.ParticipantTypeCreature {
		return false
	}
	return slices.ContainsFunc(a.rules.GetCreatureSkillIDs(int(p.EntityID)), func(id int) bool {
		info := a.rules.GetSkillInfo(id)
		return info != nil && info.Rule != nil && info.Rule.Heals()
	})
}

func (a *arena) pick(p *combat.Participant, worth func(fighterSkill) float64) int {
	best, chosen := 0.0, 0
	for _, s := range a.known[p.ID] {
		if value := worth(s); value > best && s.info.Template.MPCost+int(s.info.Rule.ShareMP*float64(p.MaxMP)) <= p.CurrentMP {
			best, chosen = value, s.id
		}
	}
	return chosen
}

type record struct {
	won     bool
	ended   bool
	rounds  int
	left    float64
	fallen  []string
	fighter []*combat.Participant
	blows   map[string]*tally
}

func (a *arena) play(ctx context.Context, roster []int64, enemies []appcombat.NPCTemplateData) (record, error) {
	battle, err := a.service.StartPVEBattleWithRoster(ctx, roster, fightMap, 0, enemies, true)
	if err != nil {
		return record{}, err
	}
	return a.run(ctx, battle)
}

func (a *arena) run(ctx context.Context, battle *combat.Battle) (record, error) {
	if err := a.learn(ctx, battle); err != nil {
		return record{}, err
	}
	r := record{fighter: slices.Clone(battle.Participants), blows: a.blows}
	result := &combat.RoundResult{}
	for r.rounds < roundLimit && !result.BattleEnded {
		processor := combat.NewTurnProcessor(battle, a.rules)
		for _, p := range battle.Participants {
			if !p.IsAlive || p.EntityType != combat.ParticipantTypeCharacter && p.EntityType != combat.ParticipantTypePet {
				continue
			}
			processor.SetCommand(a.choose(battle, p))
		}
		battle.CurrentRound = min(battle.CurrentRound, serverLimit-1)
		result = processor.ProcessRound()
		a.count(result.Actions)
		r.rounds++
		if r.rounds == serverLimit {
			r.left = lifeLeft(r.fighter)
		}
	}
	r.ended = result.BattleEnded
	r.won = result.BattleEnded && result.Winner == combat.SidePlayer
	for _, p := range r.fighter {
		if p.Side == combat.SidePlayer && !p.IsAlive {
			r.fallen = append(r.fallen, p.Name)
		}
	}
	return r, nil
}

func lifeLeft(fighters []*combat.Participant) float64 {
	now, full := 0, 0
	for _, p := range fighters {
		if p.Side == combat.SideEnemy {
			now, full = now+max(p.CurrentHP, 0), full+p.MaxHP
		}
	}
	return float64(now) / float64(max(full, 1))
}

func (w *world) fight(ctx context.Context, title string, roster []int64, enemies []appcombat.NPCTemplateData) error {
	inTime, won, left, rounds := 0, 0, 0.0, []int{}
	sum, fallen := map[string]*tally{}, map[string]int{}
	var last record
	for range repeats {
		r, err := w.newArena().play(ctx, roster, enemies)
		if err != nil {
			return err
		}
		last, left = r, left+r.left
		rounds = append(rounds, r.rounds)
		won += int(bit(r.won))
		inTime += int(bit(r.won && r.rounds <= serverLimit))
		for _, name := range r.fallen {
			fallen[name]++
		}
		for id, t := range r.blows {
			if sum[id] == nil {
				sum[id] = &tally{skills: map[string]int{}}
			}
			sum[id].add(t)
		}
	}
	slices.Sort(rounds)
	fmt.Printf("\n## %s\n  won by round %d: %d/%d, won without the limit: %d/%d, rounds %v, enemy life left at round %d: %.0f%%, fallen %v\n",
		title, serverLimit, inTime, repeats, won, repeats, rounds, serverLimit, 100*left/repeats, fallen)
	report(last.fighter, sum)
	return nil
}

func report(fighters []*combat.Participant, sum map[string]*tally) {
	for _, p := range fighters {
		t := sum[p.ID]
		fmt.Printf("  %-34s HP %d atk %d/%d def %d/%d | hits %d miss %d crit %d mean %d best %d %v\n",
			strings.TrimSpace(p.Name), p.MaxHP, p.Attack, p.MagicAttack, p.Defense, p.MagicDefense, t.hits, t.misses, t.crits, t.total/max(t.hits, 1), t.best, t.skills)
	}
}

func (t *tally) add(o *tally) {
	t.hits, t.misses, t.crits, t.total, t.best = t.hits+o.hits, t.misses+o.misses, t.crits+o.crits, t.total+o.total, max(t.best, o.best)
	for name, times := range o.skills {
		t.skills[name] += times
	}
}

func (a *arena) count(actions []*combat.BattleAction) {
	for _, action := range actions {
		t := a.blows[action.ActorID]
		if t == nil {
			continue
		}
		if action.SkillName != "" {
			t.skills[action.SkillName]++
		}
		if action.IsMiss {
			t.misses++
		}
		if action.Damage > 0 {
			t.hits++
			t.total += action.Damage
			t.best = max(t.best, action.Damage)
			t.crits += int(bit(action.IsCritical))
		}
	}
}

func share(p *combat.Participant) float64 { return float64(p.CurrentHP) / float64(max(p.MaxHP, 1)) }

func bit(yes bool) float64 {
	if yes {
		return 1
	}
	return 0
}

func use(p, target *combat.Participant, skill int) *combat.BattleCommand {
	return &combat.BattleCommand{ActorID: p.ID, TargetID: target.ID, ActionType: combat.ClientActionSkill, SkillID: skill, SkillLevel: 1}
}
