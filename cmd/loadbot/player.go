// What one simulated player does: walks a step every 0.7 to 1.3 seconds, fights the monsters it
// meets with a second of thinking per round, opens the bag now and then, and chats on the map.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"sync"
	"time"

	"mcgame-server/internal/presentation/play"
)

const (
	stepLength  = 180
	mapMargin   = 60
	bagEvery    = 60 * time.Second
	comeBackIn  = 5 * time.Second
	professions = 4
)

type bot struct {
	number int
	o      options
	stats  *stats
	client *client
	at     play.Actor
	area   play.MapInfo
	state  play.SelfState
}

func between(from, to time.Duration) time.Duration {
	return from + rand.N(to-from)
}

func pause(ctx context.Context, d time.Duration) {
	select {
	case <-time.After(d):
	case <-ctx.Done():
	}
}

func createCharacters(o options) error {
	ctx := context.Background()
	s := newStats()
	numbers := make(chan int)
	var workers sync.WaitGroup
	for range 10 {
		workers.Go(func() {
			for number := range numbers {
				if err := createCharacter(ctx, o, s, number); err != nil {
					s.failed(err.Error())
				}
			}
		})
	}
	for number := 1; number <= o.bots[0]; number++ {
		numbers <- number
	}
	close(numbers)
	workers.Wait()
	s.print("create", o.bots[0], 0)
	return nil
}

func createCharacter(ctx context.Context, o options, s *stats, number int) error {
	c, err := dial(ctx, o.play, s)
	if err != nil {
		return err
	}
	defer c.close()
	list, err := c.signIn(ctx, number)
	if err != nil || len(list.Characters) > 0 {
		return err
	}
	_, code, err := c.ask(ctx, "character.create", play.CreateCharacterRequest{
		Name: fmt.Sprintf("Bot%05d", number), Profession: 1 + number%professions, Body: play.BodyFemale,
	})
	if err != nil || code != "" {
		return fmt.Errorf("create: %s %v", code, err)
	}
	return nil
}

func (b *bot) live(ctx context.Context) {
	for ctx.Err() == nil {
		if err := b.session(ctx); err != nil && ctx.Err() == nil {
			b.stats.failed(err.Error())
			b.stats.dropped()
			pause(ctx, comeBackIn)
		}
	}
}

func (b *bot) session(ctx context.Context) error {
	c, err := dial(ctx, b.o.play, b.stats)
	if err != nil {
		return fmt.Errorf("connect failed")
	}
	defer c.close()
	b.client = c
	list, err := c.signIn(ctx, b.number)
	if err != nil {
		return err
	}
	if len(list.Characters) == 0 {
		return fmt.Errorf("no character, run -mode create first")
	}
	if _, code, err := c.ask(ctx, "character.enter", play.EnterRequest{CharacterID: list.Characters[0].ID}); err != nil || code != "" {
		return fmt.Errorf("enter: %s %v", code, err)
	}
	b.stats.online(1)
	defer b.stats.online(-1)
	bagAt, chatAt := time.Now().Add(between(0, bagEvery)), time.Now().Add(between(0, b.o.chat))
	for ctx.Err() == nil {
		if err := b.takeEvents(ctx); err != nil {
			return err
		}
		if b.state.HPMax > 0 && b.state.HP <= 0 {
			if _, _, err := c.ask(ctx, "world.go_safe", play.Empty{}); err != nil {
				return err
			}
		}
		if err := b.step(ctx); err != nil {
			return err
		}
		if time.Now().After(bagAt) {
			bagAt = time.Now().Add(bagEvery)
			if _, _, err := c.ask(ctx, "bag.list", play.Empty{}); err != nil {
				return err
			}
		}
		if time.Now().After(chatAt) {
			chatAt = time.Now().Add(b.o.chat)
			if _, _, err := c.ask(ctx, "chat.say", play.SayRequest{Scope: play.ScopeMap, Text: "Có ai đi cùng không?"}); err != nil {
				return err
			}
		}
		pause(ctx, between(700*time.Millisecond, 1300*time.Millisecond))
	}
	return nil
}

func (b *bot) step(ctx context.Context) error {
	x := min(max(b.at.X+rand.IntN(2*stepLength)-stepLength, mapMargin), max(b.area.Width-mapMargin, mapMargin))
	y := min(max(b.at.Y+rand.IntN(stepLength)-stepLength/2, mapMargin), max(b.area.Height-mapMargin, mapMargin))
	_, code, err := b.client.ask(ctx, "world.move", play.MoveRequest{X: x, Y: y})
	if err == nil && code == "" {
		b.at.X, b.at.Y = x, y
	}
	return err
}

func (b *bot) takeEvents(ctx context.Context) error {
	for {
		select {
		case m := <-b.client.events:
			switch m.Event {
			case "world.entered":
				var entered play.WorldEntered
				if json.Unmarshal(m.Data, &entered) == nil {
					b.at, b.area = entered.Self, entered.Map
				}
			case "world.actor_moved":
				var moved play.ActorMoved
				if json.Unmarshal(m.Data, &moved) == nil && moved.ActorID == b.at.ID {
					b.at.X, b.at.Y = moved.X, moved.Y
				}
			case "self.changed":
				_ = json.Unmarshal(m.Data, &b.state)
			case "battle.started":
				var started play.BattleStarted
				if json.Unmarshal(m.Data, &started) == nil {
					b.stats.fought()
					if err := b.fight(ctx, started.Fighters); err != nil {
						return err
					}
				}
			case "session.ended":
				return fmt.Errorf("the server ended the session")
			}
		default:
			return nil
		}
	}
}

func (b *bot) fight(ctx context.Context, fighters []play.Fighter) error {
	for round := 0; round < 60 && ctx.Err() == nil; round++ {
		pause(ctx, between(time.Second, 3*time.Second))
		target := -1
		for _, f := range fighters {
			if f.Side == play.SideEnemy && f.HP > 0 {
				target = f.Place
				break
			}
		}
		if _, code, err := b.client.ask(ctx, "battle.act", play.BattleActRequest{Action: play.ActionAttack, Target: target}); err != nil {
			return err
		} else if code != "" {
			break
		}
		last, ended := b.lastRound()
		if ended {
			break
		}
		if last != nil {
			fighters = last
		}
	}
	_, _, err := b.client.ask(ctx, "battle.finish", play.Empty{})
	return err
}

func (b *bot) lastRound() ([]play.Fighter, bool) {
	var fighters []play.Fighter
	for {
		select {
		case m := <-b.client.events:
			if m.Event == "self.changed" {
				_ = json.Unmarshal(m.Data, &b.state)
			}
			if m.Event != "battle.round" {
				continue
			}
			var round play.BattleRound
			if json.Unmarshal(m.Data, &round) == nil {
				fighters = round.Fighters
				if round.Ended {
					return fighters, true
				}
			}
		default:
			return fighters, false
		}
	}
}
