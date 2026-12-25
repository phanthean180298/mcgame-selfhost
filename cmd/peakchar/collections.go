// Features that are a collection of many places: forms, books, talents, spirit vessels, seals, fairy and monster hearts.
package main

import (
	"context"
	"fmt"
	"strconv"

	"mcgame-server/internal/application/monsterheart"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"
)

const (
	petRuneOffset   = 760
	talentTop       = 5
	talentStones    = 11
	fairyExp        = 123500
	fairyGrowth     = 10437500
	fairyFull       = 10000
	sealLevel       = 5
	heartVesselTop  = 6
	heartColorTop   = 5
	decoLevel50Base = 4
)

var (
	physicalRunes = []int{80, 40, 600, 160, 200, 240, 360, 640}
	magicRunes    = []int{120, 40, 680, 160, 200, 240, 360, 720}

	stoneProps = map[int][2]int{1: {6, 7}, 2: {13, 59}, 3: {60, 1}, 4: {4, 62}}

	physicalSeals = map[int]int{1: 2, 2: 1, 6: 1, 7: 8, 8: 12, 9: 14, 10: 13, 11: 7, 13: 7, 14: 7}
	magicSeals    = map[int]int{4: 5, 5: 4, 6: 4, 7: 10, 8: 11, 9: 12, 10: 7, 11: 8, 13: 14, 14: 13}

	fairySkills = []int{5919, 5922, 5925, 5928, 5931, 5934, 6265, 6268, 6241, 6244, 6259}
	fairyActive = []int{6265, 6268, 6241, 6244, 6259}
)

func forAttack[T any](attack int, physical, magic T) T {
	if attack == propAttack {
		return physical
	}
	return magic
}

func mountForms() state {
	forms := state{}
	for id := 1; id <= 20; id++ {
		forms[strconv.Itoa(id)] = 1
	}
	return forms
}

func (w *world) mysteries() state {
	books := state{}
	for kind := 1; kind <= 20; kind++ {
		book := state{}
		for level := 1; level <= 6; level++ {
			for _, row := range w.data.MysListMystreByKindLevel(kind, level) {
				book[strconv.Itoa(int(row.ID))] = int(row.ID)
			}
		}
		if len(book) > 0 {
			books[strconv.Itoa(kind)] = book
		}
	}
	return books
}

func (w *world) handbook() state {
	entries := state{}
	for _, entry := range w.data.GetAllCreatureHandbooks() {
		entries[strconv.Itoa(entry.GetID())] = state{"pid": entry.GetID(), "activedNum": int(entry.ActiveNum1 + entry.ActiveNum2 + entry.ActiveNum3 + entry.ActiveNum4), "actived": true}
	}
	return entries
}

func (w *world) talents(p plan) state {
	rows, sockets, stones := state{}, state{}, map[int]map[int]*models.PetTalentTemplate{}
	for _, row := range w.data.GetAllPetTalents() {
		if int(row.Lv) != talentTop {
			continue
		}
		sid, page := int(row.Sid), int(row.Sid)/10000
		if sid%100 >= talentStones-1 && row.PropType > 0 {
			if stones[page] == nil {
				stones[page] = map[int]*models.PetTalentTemplate{}
			}
			if best := stones[page][int(row.PropType)]; best == nil || row.PropVal > best.PropVal {
				stones[page][int(row.PropType)] = row
			}
			continue
		}
		rows[strconv.Itoa(sid)] = int(row.ID)
	}
	for page, props := range stoneProps {
		props[1] = p.leaning(props[1], propCounter, props[1])
		for i, prop := range props {
			if stone := stones[page][prop]; stone != nil {
				sockets[strconv.Itoa(page*10000+talentStones-1+i)] = int(stone.ID)
			}
		}
	}
	return state{"tal": rows, "inTal": sockets, "bag": state{}}
}

func decoHoles(attack int) state {
	return count(1, 4, func(position int) interface{} {
		shapes := ""
		for id := position; id <= 20; id += 4 {
			shapes += fmt.Sprintf(",%d:1", id)
		}
		hole := state{"hid": 50*position + decoLevel50Base, "activeFlag": "{r:{},s:{" + shapes[1:] + "}}", "showLvl": 3, "isShow": 0}
		for i, id := range forAttack(attack, physicalRunes, magicRunes) {
			hole["r"+strconv.Itoa(2*i+1)] = id
			hole["r"+strconv.Itoa(2*i+2)] = physicalRunes[i] + petRuneOffset
		}
		return hole
	})
}

func seals(attack int) state {
	partner := forAttack(attack, physicalSeals, magicSeals)
	stones := state{}
	for i, prop := range gemProps(attack) {
		stones["s"+strconv.Itoa(i+1)] = gemOf[partner[prop]]
	}
	return count(1, 12, same(state{"lvl": sealLevel, "data": stones}))
}

func (w *world) fairy(attack int) state {
	id := forAttack(attack, 5, 13)
	fairy := state{"id": 1, "tid": id, "state": 1, "binded": 1, "exp": fairyExp, "gexp": fairyGrowth, "doh": fairyFull, "cc": 0}
	for _, row := range w.data.GetAllFairyTempaltes() {
		if int(row.ID) != id {
			continue
		}
		fairy["name"] = row.Name
		for key, value := range map[string]float64{"sta": row.Sta, "staG": row.StaG, "ste": row.Ste, "steG": row.SteG, "agi": row.Agi, "agiG": row.AgiG, "inte": row.Inte, "inteG": row.InteG, "ener": row.Ener, "enerG": row.EnerG} {
			fairy[key] = value
		}
	}
	learned, active := state{}, state{}
	for i, skill := range fairySkills {
		learned["s"+strconv.Itoa(i+1)] = skill
	}
	for i, skill := range fairyActive {
		active["c"+strconv.Itoa(i)] = skill
	}
	fairy["skillFlag"], fairy["skillConfig"] = learned, state{"select": 0, "0": active}
	return state{"1": fairy}
}

func (w *world) placeHearts(ctx context.Context, charID int64, lean int) error {
	best := map[int]int{}
	for id := 1; id <= 5000; id++ {
		heart := w.data.GetMonsterHeart(id)
		if heart == nil || int(heart.Color) != heartColorTop {
			continue
		}
		kind := int(heart.Type)
		if held := w.data.GetMonsterHeart(best[kind]); held == nil || heart.HeartTalent > held.HeartTalent || heart.HeartTalent == held.HeartTalent && int(heart.PropType) == lean {
			best[kind] = id
		}
	}
	start := monsterheart.NewState()
	for box := 1; box <= monsterheart.BoxCount; box++ {
		start.HeartBoxLev[box] = heartVesselTop
		for hole := 1; hole <= monsterheart.HoleCount; hole++ {
			start.HadActHole[box][hole] = monsterheart.EmptySlot
		}
	}
	for i, name := range []string{"ren", "shou", "zhi", "ji", "mo", "lon", "te"} {
		if id := best[i+1]; id > 0 {
			start.Bag[name][id] = monsterheart.BagEntry{ItemID: id, N: monsterheart.BoxCount * monsterheart.HoleCount}
		}
	}
	if err := w.features.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{CharacterID: charID, FeatureKey: domainfeature.FeatureMonsterHeart, State: start.Encode()}); err != nil {
		return err
	}
	for box := 1; box <= monsterheart.BoxCount; box++ {
		for hole, kind := range w.heartKinds(box, best) {
			if _, err := w.hearts.SetSlot(ctx, charID, best[kind], hole, box); err != nil {
				return fmt.Errorf("heart kind %d in box %d hole %d: %w", kind, box, hole, err)
			}
		}
	}
	return nil
}
