package play

import (
	"context"
	"testing"
	"time"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
)

const ownID = "9007199254740993"

func newFight() *combat.Battle {
	battle := combat.NewBattle(combat.BattleTypePVE, 2)
	own := combat.NewParticipant(ownID, "Lan", combat.SidePlayer, false)
	own.EntityType, own.EntityID, own.Position = combat.ParticipantTypeCharacter, 9007199254740993, 12
	own.MaxHP, own.CurrentHP, own.MaxMP, own.CurrentMP = 100, 80, 30, 30
	monster := combat.NewParticipant("npc_0", "Tên quái", combat.SideEnemy, true)
	monster.EntityType, monster.EntityID, monster.Position = combat.ParticipantTypeCreature, 501, 2
	monster.MaxHP, monster.CurrentHP = 40, 40
	battle.AddParticipant(own)
	battle.AddParticipant(monster)
	battle.Start()
	return battle
}

func (g *fakeGame) registerBattle(d *rtmp.RPCDispatcher) {
	d.Register("cbom", func(ctx *rtmp.RPCContext, _ []any) (any, error) {
		if g.battle == nil {
			return nil, nil
		}
		ctx.Connection.SetBattleID(g.battle.ID)
		g.battle.AddWatcher(ctx.Connection)
		return nil, ctx.Connection.SendCallback("onBattleStart", map[string]any{"cList": "secret"})
	})
	d.Register("battleUpdateCmd", func(_ *rtmp.RPCContext, args []any) (any, error) {
		g.commands <- args[0].([]any)[0].(map[string]any)
		monster := g.battle.GetParticipantByPosition(2)
		monster.TakeDamage(40)
		for _, a := range []*combat.BattleAction{
			{ActorPosition: 12, TargetPosition: 2, TargetID: "npc_0", ActionType: combat.ActionTypeMoveToTarget},
			{ActorPosition: 12, TargetPosition: 2, TargetID: "npc_0", ActionType: combat.ActionTypeSkill, SkillID: 1010, Damage: 55, IsCritical: true},
			{ActorPosition: 2, TargetPosition: 12, TargetID: ownID, ActionType: combat.ActionTypeDefended},
			{ActorPosition: 2, TargetPosition: 2, TargetID: "npc_0", ActionType: combat.ActionTypeDie},
		} {
			g.battle.AddAction(a)
		}
		g.battle.End(&combat.BattleResult{WinnerSide: combat.SidePlayer, CharacterRewards: map[int64]*combat.CharacterReward{
			9007199254740993: {ExpReward: 7, MoneyReward: 9, ItemRewards: []combat.ItemDrop{{TemplateID: 33, StackCount: 2, ItemData: map[string]any{"itemType": 3}}}},
		}})
		g.battle.BroadcastToWatchers("onBattlePlayList", "secret")
		g.battle.BroadcastToWatchers("onBattlePlayList", "secret")
		return map[string]any{"success": true}, nil
	})
	d.Register("battlePlayEnd", func(ctx *rtmp.RPCContext, args []any) (any, error) {
		ctx.Connection.ClearBattle()
		g.finished <- args[0].(string)
		return nil, ctx.Connection.SendCallback("onAddCharactorSlot", map[string]any{"secret": 1})
	})
	d.Register("say", func(ctx *rtmp.RPCContext, args []any) (any, error) {
		for channel, message := range map[int]string{0: "<b>" + args[3].(string) + "</b>", 6: "other channel"} {
			_ = ctx.Connection.SendCallback("onSay", map[string]any{"id": int64(4), "name": "Minh", "channelId": channel, "msg": message})
		}
		return nil, nil
	})
	d.Register("toSafe", func(*rtmp.RPCContext, []any) (any, error) {
		g.hp.Store(50)
		return map[string]any{"success": true, "mapId": 1, "posX": 300, "posY": 400}, nil
	})
	d.Register("useItem", func(ctx *rtmp.RPCContext, args []any) (any, error) {
		if args[2].(int64) == 12 {
			return nil, ctx.Connection.SendCallback("itemMultitoSel", nil, 1)
		}
		g.hp.Store(100)
		return map[string]any{"success": true}, nil
	})
}

func (g *fakeGame) State(context.Context, int64) (SelfState, error) {
	return SelfState{Level: 5, HP: int(g.hp.Load()), HPMax: 100}, nil
}

func (g *fakeGame) Skills(context.Context, int64) ([]Skill, error) {
	return []Skill{{ID: 1010, Level: 3, MPCost: 10, Target: TargetEnemy}, {ID: 1011, Level: 1, MPCost: 99, Target: TargetEnemy}}, nil
}

func (g *fakeGame) Bag(context.Context, int64) ([]BagItem, error) {
	return []BagItem{
		{ID: "11", ItemID: 33, Kind: ItemConsumable, Place: PlaceBag, Count: 2, UsableInBattle: true, HealsHP: 50}, {ID: "12", ItemID: 34, Kind: ItemConsumable, Place: PlaceBag, Count: 1},
		{ID: "13", ItemID: 35, Kind: ItemMaterial, Place: PlaceBag, Count: 1}, {ID: "14", ItemID: 36, Kind: ItemEquipment, Place: PlaceWorn, Count: 1},
	}, nil
}

func (g *fakeGame) Battle(string) *combat.Battle { return g.battle }

func (g *fakeGame) Rejoin(conn *rtmp.Connection, _ string) *combat.Battle {
	if g.battle == nil || !g.battle.IsActive() {
		return nil
	}
	conn.SetBattleID(g.battle.ID)
	g.battle.AddWatcher(conn)
	return g.battle
}

func TestBattleFromTheFirstStepToTheRewards(t *testing.T) {
	server, game, _ := startGateway(t, nil)
	p := inTheWorld(t, server)
	if code, _ := p.ask("battle.act", BattleActRequest{Action: ActionAttack, Target: 2}); code != string(CodeNotInBattle) {
		t.Fatalf("acting without a battle gave %q", code)
	}
	game.battle = newFight()
	time.Sleep(meetInterval)
	started := find(p.must("world.move", MoveRequest{X: 200, Y: 1200}), "battle.started")
	if started == nil || started["ownPlace"] != float64(12) || started["resumed"] != false {
		t.Fatalf("started = %v", started)
	}
	monster := started["fighters"].([]any)[0].(map[string]any)
	if monster["kind"] != FighterMonster || monster["monsterId"] != float64(501) || monster["name"] != "" || monster["side"] != SideEnemy {
		t.Fatalf("monster = %v", monster)
	}

	for want, r := range map[ErrorCode]BattleActRequest{
		CodeBadRequest:  {Action: ActionAttack, Target: 5},
		CodeNotFound:    {Action: ActionSkill, Target: 2, SkillID: 77},
		CodeNotEnoughMP: {Action: ActionSkill, Target: 2, SkillID: 1011},
		CodeNotUsable:   {Action: ActionItem, ItemID: "13"},
	} {
		if code, _ := p.ask("battle.act", r); code != string(want) {
			t.Fatalf("%+v gave %q, want %q", r, code, want)
		}
	}
	if code, _ := p.ask("battle.finish", Empty{}); code != string(CodeInBattle) {
		t.Fatalf("finishing a running battle gave %q", code)
	}
	if code, _ := p.ask("bag.use", BagItemRequest{ID: "11"}); code != string(CodeInBattle) {
		t.Fatalf("using the bag in battle gave %q", code)
	}

	messages := p.must("battle.act", BattleActRequest{Action: ActionSkill, Target: 2, SkillID: 1010})
	if command := <-game.commands; command["level"] != float64(3) || command["id"] != float64(1010) || command["tid"] != float64(2) {
		t.Fatalf("command = %v", command)
	}
	if len(messages) != 2 {
		t.Fatalf("a round sent twice by the game must arrive once: %v", messages)
	}
	round := find(messages, "battle.round")
	steps := round["steps"].([]any)
	hit := steps[0].(map[string]any)
	if len(steps) != 2 || hit["amount"] != float64(55) || hit["targetHp"] != float64(0) || hit["blocked"] != true || steps[1].(map[string]any)["kind"] != StepDefeated {
		t.Fatalf("steps = %v", steps)
	}
	if round["ended"] != true || round["outcome"] != OutcomeWon {
		t.Fatalf("round = %v", round)
	}

	done := p.must("battle.finish", Empty{})
	reward := done[len(done)-1]["data"].(map[string]any)
	if reward["exp"] != float64(7) || reward["items"].([]any)[0].(map[string]any)["kind"] != ItemMaterial {
		t.Fatalf("rewards = %v", reward)
	}
	if find(done, "bag.changed") == nil || find(done, "self.changed") == nil {
		t.Fatalf("bag and stats were not announced: %v", done)
	}
	if code, _ := p.ask("battle.finish", Empty{}); code != string(CodeNotInBattle) {
		t.Fatalf("a second finish gave %q", code)
	}
}

func TestReturnToARunningBattle(t *testing.T) {
	server, game, _ := startGateway(t, nil)
	game.battle = newFight()
	p, err := dial(t, server, nil)
	if err != nil {
		t.Fatal(err)
	}
	p.must("session.hello", HelloRequest{Protocol: ProtocolVersion})
	p.must("session.sign_in", SignInRequest{Username: "lan", Password: "pass"})
	messages := p.must("character.enter", EnterRequest{CharacterID: ownID})
	if started := find(messages, "battle.started"); started == nil || started["resumed"] != true {
		t.Fatalf("messages = %v", messages)
	}
	p.must("battle.act", BattleActRequest{Action: ActionDefend})
	_ = p.socket.CloseNow()
	select {
	case id := <-game.finished:
		if id != game.battle.ID {
			t.Fatalf("finished %q", id)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("a won battle was not settled when the connection was lost")
	}
}

func TestChatBagAndTheSafePoint(t *testing.T) {
	server, game, _ := startGateway(t, nil)
	game.hp.Store(0)
	p := inTheWorld(t, server)
	if code, _ := p.ask("world.move", MoveRequest{X: 180, Y: 1220}); code != string(CodeDefeated) {
		t.Fatalf("walking while defeated gave %q", code)
	}
	back := p.must("world.go_safe", Empty{})
	if at := find(back, "world.actor_moved"); at["x"] != float64(300) || at["instant"] != true {
		t.Fatalf("back = %v", back)
	}
	if self := find(back, "self.changed"); self["hp"] != float64(50) {
		t.Fatalf("self = %v", self)
	}

	said := p.must("chat.say", SayRequest{Scope: ScopeMap, Text: " chào "})
	if message := find(said, "chat.message"); len(said) != 2 || message["text"] != "chào" || message["scope"] != ScopeMap {
		t.Fatalf("said = %v", said)
	}
	for _, r := range []SayRequest{{Scope: "guild", Text: "a"}, {Scope: ScopeMap, Text: "/add 1 1"}, {Scope: ScopeMap, Text: " "}} {
		if code, _ := p.ask("chat.say", r); code != string(CodeBadRequest) {
			t.Fatalf("%+v gave %q", r, code)
		}
	}

	used := p.must("bag.use", BagItemRequest{ID: "11"})
	if self := find(used, "self.changed"); self["hp"] != float64(100) || len(used[len(used)-1]["data"].(map[string]any)["items"].([]any)) != 4 {
		t.Fatalf("used = %v", used)
	}
	for id, want := range map[string]ErrorCode{"12": CodeNotUsable, "13": CodeNotUsable, "14": CodeNotUsable, "99": CodeNotFound} {
		if code, _ := p.ask("bag.use", BagItemRequest{ID: id}); code != string(want) && code != string(CodeTooFast) {
			t.Fatalf("using %s gave %q", id, code)
		}
		time.Sleep(850 * time.Millisecond)
	}
}

func TestPotionInBattleAnnouncesTheBag(t *testing.T) {
	for actor, want := range map[string]bool{ownID: true, ownID + "_pet": true, "77": false} {
		battle := newFight()
		v := &view{selfID: ownID, battle: battle}
		battle.AddAction(&combat.BattleAction{ActorID: actor, ActorPosition: 12, TargetPosition: 12, ActionType: combat.ActionTypeItem})
		v.translate("onBattlePlayList", nil)
		if v.bagStale != want {
			t.Errorf("item used by %s: bag announced = %v", actor, v.bagStale)
		}
	}
}
