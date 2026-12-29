// Gear of a peak character: orange Trác Việt with the best rolls, 10 stars, 10 holes, sublimation 50 and one maker.
// The crafting roll may swap the two lines of a magic weapon, so its lines are written again from the template.
// Kỳ Linh is left out because its highest values are guesses of this server.
package main

import (
	"context"
	"fmt"
	"strconv"

	"mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata/models"
)

const (
	gearElement    = 1
	mainWeaponStar = 20
	mainWeaponRing = 2.0
	subWeaponStar  = 3
	wingTemplate   = 1911
	wingStars      = 10
	gearHoles      = 10
	refineHP       = 12000
	refineAttack   = 3000
	refineMagic    = 2400
	refineSpeed    = 1200
	refineDefence  = 10000
	refineCritical = 4
)

var (
	subWeapons     = []int{1431, 1430, 1429, 1428, 1663}
	wingFeathers   = []int{3148, 3148, 3149, 3149, 3151, 3151, 3153, 3153}
	petSuit        = []int{2166, 2168, 2167, 2171, 2169, 2170}
	bestMultiplier = func() float64 { _, high := domainitem.EquipmentQualityMultiplierRange(gearQuality); return high }()
)

func (w *world) newGear(ctx context.Context, char *domainchar.Character, templateID int, change func(*domainitem.Item, *models.EquiptTemplateTemplate)) (*domainitem.Item, error) {
	tpl := w.items.GetEquipmentTemplate(templateID)
	if tpl == nil {
		return nil, fmt.Errorf("no gear %d", templateID)
	}
	added, err := w.items.AddItemWithBind(ctx, char.ID, templateID, domainitem.ItemTypeEquipment, 1, true)
	if err != nil {
		return nil, fmt.Errorf("add gear %d: %w", templateID, err)
	}
	if takesQuality(tpl) {
		if _, err := w.items.UpdateEquipmentQuality(ctx, added.ID, gearQuality); err != nil {
			return nil, err
		}
	}
	it, err := w.itemRepo.FindByID(ctx, added.ID)
	if err != nil {
		return nil, err
	}
	change(it, tpl)
	if err := refuse(ownerOf(char).gearFaults(it, tpl)...); err != nil {
		return nil, err
	}
	return it, w.itemRepo.Update(ctx, it)
}

func setStars(it *domainitem.Item, stars int) {
	it.StarLevel = stars
	it.Properties["upgradeNum"] = stars
}

func bestRolls(it *domainitem.Item, tpl *models.EquiptTemplateTemplate) {
	for _, line := range []struct {
		key  string
		prop float64
		num  float64
	}{{"main1", tpl.MainProp1, tpl.MainPropNum1}, {"main2", tpl.MainProp2, tpl.MainPropNum2}, {"1", tpl.Prop1, tpl.PropNum1}, {"2", tpl.Prop2, tpl.PropNum2}} {
		if line.prop <= 0 {
			continue
		}
		name, number := "prop"+line.key, "propNum"+line.key
		if len(line.key) > 1 {
			name, number = "mainProp"+line.key[4:], "mainPropNum"+line.key[4:]
		}
		it.Properties[name], it.Properties[number] = int(line.prop), int(line.num*bestMultiplier)
	}
	locked := int(tpl.BindPropNum * bestMultiplier)
	it.Properties["bindMainPropNum1"], it.Properties["bindMainPropNum2"] = locked, locked
}

func (w *world) wearGear(ctx context.Context, char *domainchar.Character, p plan) error {
	gems := gemProps(p.attack)
	for _, templateID := range p.gear {
		it, err := w.newGear(ctx, char, templateID, func(it *domainitem.Item, tpl *models.EquiptTemplateTemplate) {
			bestRolls(it, tpl)
			setStars(it, gearStars)
			it.Properties["maker"], it.Properties["element"] = p.name, gearElement
			it.Properties["flag"] = item.Sublimation{Level: item.SublimeMaxLevel, Element: gearElement}.Flag()
			for i := range gearHoles {
				it.Properties["t"+strconv.Itoa(i+1)] = gemOf[gems[i]]
			}
		})
		if err != nil {
			return err
		}
		if _, err := w.items.EquipItem(ctx, char.ID, it.ID, -1); err != nil {
			return fmt.Errorf("wear %d: %w", templateID, err)
		}
	}
	return w.wearWeaponsAndWings(ctx, char, p)
}

func (w *world) wearWeaponsAndWings(ctx context.Context, char *domainchar.Character, p plan) error {
	refined := &domainmw.SubFlag{}
	refined.Set(0, &domainmw.SuccinctSlot{PropType: p.attack, PropVal: map[int]float64{propAttack: refineAttack, propMagic: refineMagic}[p.attack]})
	refined.Set(1, &domainmw.SuccinctSlot{PropType: propHP, PropVal: refineHP})
	refined.Set(2, &domainmw.SuccinctSlot{PropType: 13, PropVal: refineCritical})
	flag, err := refined.Encode()
	if err != nil {
		return err
	}
	changes := map[int]func(*domainitem.Item, *models.EquiptTemplateTemplate){
		p.weapon: func(it *domainitem.Item, tpl *models.EquiptTemplateTemplate) {
			setStars(it, mainWeaponStar)
			it.ColorCode = domainmw.LevelColorCode(mainWeaponStar)
			it.Properties["color"] = strconv.Itoa(domainitem.EquipmentDisplayColorFromColorCode(it.ColorCode))
			it.Properties["mainProp1"], it.Properties["mainProp2"] = int(tpl.MainProp1), int(tpl.MainProp2)
			domainmw.SetPropFloat(it, domainmw.PropKeyMainPropNum1, tpl.MainPropNum1*mainWeaponRing)
			domainmw.SetPropFloat(it, domainmw.PropKeyMainPropNum2, tpl.MainPropNum2*mainWeaponRing)
		},
		wingTemplate: func(it *domainitem.Item, tpl *models.EquiptTemplateTemplate) {
			bestRolls(it, tpl)
			setStars(it, wingStars)
			for i := range gearHoles {
				it.Properties["t"+strconv.Itoa(i+1)] = 0
				if i < len(wingFeathers) {
					it.Properties["t"+strconv.Itoa(i+1)] = wingFeathers[i]
				}
			}
		},
	}
	for _, id := range subWeapons {
		changes[id] = func(it *domainitem.Item, _ *models.EquiptTemplateTemplate) {
			setStars(it, subWeaponStar)
			it.Properties[domainmw.PropKeyFlag] = flag
		}
	}
	for _, id := range append([]int{p.weapon, wingTemplate}, subWeapons...) {
		it, err := w.newGear(ctx, char, id, changes[id])
		if err != nil {
			return err
		}
		if _, err := w.items.EquipItem(ctx, char.ID, it.ID, -1); err != nil {
			return fmt.Errorf("wear %d: %w", id, err)
		}
	}
	return nil
}
