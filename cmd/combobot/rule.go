// The approved rule of the chain, written from docs/research/2026-12-29_06_COMBO_XA_THU_RESEARCH.md and not from the server code,
// so that a fault of the server is not repeated here.
package main

const (
	light = 1
	dark  = 2
	wind  = 3
	earth = 4
	water = 5
	fire  = 6
)

var elementName = map[int]string{0: "-", light: "Quang", dark: "Ám", wind: "Phong", earth: "Địa", water: "Thủy", fire: "Hỏa"}

var signOf = map[int]int{2465: light, 2466: dark, 2467: earth, 2468: fire, 2469: wind, 2470: water}

type family struct {
	name                      string
	mark                      int
	element, cost, share, ids []int
}

type shot struct {
	ID, Level, Element, Cost, Mark, Share int
	Name                                  string
}

type chain struct {
	Life, Mark   int
	Kept         bool
	Waits, Until int
	Lit          bool
}

func next(element, life int) int {
	rest := life % 4
	switch element {
	case light:
		return dark
	case dark:
		return []int{wind, earth, water, fire}[rest]
	}
	if rest == 3 {
		return light
	}
	return map[int]int{water: fire, fire: wind, wind: earth, earth: water}[element]
}

func (c *chain) matches(s shot, round int) bool { return c.Waits == s.Element && round <= c.Until }

func (c *chain) cast(s shot, manaLeft, life, round int) {
	c.Lit = manaLeft%3 == s.Mark
	if c.Lit {
		c.Life, c.Mark, c.Kept = life, s.Mark, true
	}
	c.Waits, c.Until = 0, round+1
	if c.Kept && c.Mark == s.Mark {
		c.Waits = next(s.Element, c.Life)
	}
}

func (c *chain) sign() int {
	if c.Lit {
		return c.Waits
	}
	return 0
}

func (c *chain) fightOver() { c.Waits, c.Until, c.Lit = 0, 0, false }

func (c *chain) lost() { *c = chain{} }
