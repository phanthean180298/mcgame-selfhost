// Open-sourced by BaoLT

// What a whole set of four decoration shapes gives on top of its shapes, and what two linked sets give together.
// The client data holds no such numbers. They come from the reference folder of Phan (picture Horcrux_10), approved on
// 29 December 2026. Attack there means both attacks, as on every shape. That folder links Solomon with Thanh De and Mong Ma with
// Tan Xuan, unlike the column link_suit_id, so the pair is taken from here and not from the client. Hoang De has no link.
// Owning the shapes is enough, they need not be worn, the same as the stats of a single shape.
package dress

import (
	"strconv"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
)

const (
	suitMongMa   = 1
	suitSolomon  = 2
	suitThanhDe  = 3
	suitTanXuan  = 4
	suitHoangDe  = 5
	noLink       = "null"
	propHP       = 1
	propPhysical = 4
	propMagic    = 5
	propSpeed    = 11
)

type SuitPropEntry struct {
	T       int
	PropVal int
}

type decoSuit struct {
	shapes [4]int
	gives  []SuitPropEntry
}

type decoLink struct {
	suits [2]int
	gives []SuitPropEntry
}

type DecoSuitPropResult struct {
	ActName         string
	SuitIdObj       map[string]interface{}
	SuitProp        map[string]interface{}
	ActArr          map[string]interface{}
	ActFlag         bool
	LinkProp        interface{}
	LinkFlag        bool
	ActLinkSuitFlag bool
	ActLinkSuitName string
}

var (
	decoSuits = map[int]decoSuit{
		suitMongMa:  {shapes: [4]int{9, 10, 11, 12}, gives: bothAttacks(100)},
		suitSolomon: {shapes: [4]int{1, 2, 3, 4}, gives: []SuitPropEntry{{propHP, 500}}},
		suitThanhDe: {shapes: [4]int{5, 6, 7, 8}, gives: bothAttacks(100)},
		suitTanXuan: {shapes: [4]int{13, 14, 15, 16}, gives: []SuitPropEntry{{propSpeed, 110}}},
		suitHoangDe: {shapes: [4]int{17, 18, 19, 20}, gives: []SuitPropEntry{{propHP, 1400}}},
	}
	decoLinks = []decoLink{
		{suits: [2]int{suitSolomon, suitThanhDe}, gives: append([]SuitPropEntry{{propHP, 800}}, bothAttacks(100)...)},
		{suits: [2]int{suitMongMa, suitTanXuan}, gives: append([]SuitPropEntry{{propSpeed, 110}}, bothAttacks(140)...)},
	}
)

func bothAttacks(amount int) []SuitPropEntry {
	return []SuitPropEntry{{propPhysical, amount}, {propMagic, amount}}
}

func ownsSuit(suitID int, owned map[string]interface{}) bool {
	suit, known := decoSuits[suitID]
	if !known {
		return false
	}
	for _, id := range suit.shapes {
		if _, has := owned[strconv.Itoa(id)]; !has {
			return false
		}
	}
	return true
}

func linkOf(suitID int) (partner int, gives []SuitPropEntry) {
	for _, link := range decoLinks {
		switch suitID {
		case link.suits[0]:
			return link.suits[1], link.gives
		case link.suits[1]:
			return link.suits[0], link.gives
		}
	}
	return 0, nil
}

func addSuitBonuses(bonuses *domainchar.EquipmentStatBonuses, owned map[string]interface{}) {
	add := func(gives []SuitPropEntry) {
		for _, prop := range gives {
			bonuses.AddShown(prop.T, float64(prop.PropVal))
		}
	}
	for id, suit := range decoSuits {
		if ownsSuit(id, owned) {
			add(suit.gives)
		}
	}
	for _, link := range decoLinks {
		if ownsSuit(link.suits[0], owned) && ownsSuit(link.suits[1], owned) {
			add(link.gives)
		}
	}
}

func (s *Service) GetDecoSuitProp(suitID int, owned map[string]interface{}) *DecoSuitPropResult {
	shows := s.gameData.GetDecoShowsBySuitID(suitID)
	result := &DecoSuitPropResult{
		ActName:   extractSuitName(shows),
		SuitIdObj: buildSuitIdObj(shows),
		SuitProp:  buildIndexedPropMap(decoSuits[suitID].gives),
		ActArr:    owned,
		ActFlag:   ownsSuit(suitID, owned),
		LinkProp:  noLink,
	}
	partner, gives := linkOf(suitID)
	if partner == 0 {
		return result
	}
	result.LinkProp = buildIndexedPropMap(gives)
	result.ActLinkSuitName = extractSuitName(s.gameData.GetDecoShowsBySuitID(partner))
	result.ActLinkSuitFlag = ownsSuit(partner, owned)
	result.LinkFlag = result.ActFlag && result.ActLinkSuitFlag
	return result
}

func buildSuitIdObj(shows []*models.DecoShowTemplate) map[string]interface{} {
	m := make(map[string]interface{}, len(shows))
	for _, t := range shows {
		id := int(t.ID)
		m[strconv.Itoa(id)] = id
	}
	return m
}

func buildIndexedPropMap(props []SuitPropEntry) map[string]interface{} {
	m := make(map[string]interface{}, len(props))
	for i, p := range props {
		m[strconv.Itoa(i)] = map[string]interface{}{
			"t":       p.T,
			"propVal": p.PropVal,
		}
	}
	return m
}

func extractSuitName(shows []*models.DecoShowTemplate) string {
	if len(shows) == 0 {
		return ""
	}
	minID := shows[0]
	for _, t := range shows[1:] {
		if t.ID < minID.ID {
			minID = t
		}
	}
	return minID.Name
}
