// Things and pets that wait in a mail are kept as the row they had, as JSON. These functions read them back.
package postgres

import (
	"encoding/json"
	"fmt"

	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
)

type keptPetRow struct {
	ID                    int64          `json:"id"`
	TemplateID            int            `json:"template_id"`
	Name                  string         `json:"name"`
	Level                 int            `json:"level"`
	Experience            int64          `json:"experience"`
	AptStrength           int            `json:"apt_strength"`
	AptAgility            int            `json:"apt_agility"`
	AptStamina            int            `json:"apt_stamina"`
	AptIntelligence       int            `json:"apt_intelligence"`
	AptEnergy             int            `json:"apt_energy"`
	AptStrengthEx         int            `json:"apt_strength_ex"`
	AptAgilityEx          int            `json:"apt_agility_ex"`
	AptStaminaEx          int            `json:"apt_stamina_ex"`
	AptIntelligenceEx     int            `json:"apt_intelligence_ex"`
	AptEnergyEx           int            `json:"apt_energy_ex"`
	GrowRate              float64        `json:"grow_rate"`
	GrowRateAdd           float64        `json:"grow_rate_add"`
	UpgradeNum            int            `json:"upgrade_num"`
	EvolutionLv           int            `json:"evolution_lv"`
	Element               int            `json:"element"`
	CurrentHP             int            `json:"current_hp"`
	CurrentMP             int            `json:"current_mp"`
	MaxHP                 int            `json:"max_hp"`
	MaxMP                 int            `json:"max_mp"`
	AttrPoints            int            `json:"attr_points"`
	MaxAttrPoints         int            `json:"max_attr_points"`
	DistributedAttrPoints int            `json:"distributed_attr_points"`
	Property              map[string]any `json:"property"`
}

func keptItem(raw []byte) (*item.Item, error) {
	if raw == nil {
		return nil, nil
	}
	var row struct {
		ID int64 `json:"id"`
		bagItemRow
	}
	if err := json.Unmarshal(raw, &row); err != nil {
		return nil, fmt.Errorf("read a kept item: %w", err)
	}
	return &item.Item{
		ID: row.ID, TemplateID: row.TemplateID, ItemType: row.ItemType, SlotType: item.SlotTypeBag, StackCount: row.StackCount,
		IsBound: row.IsBound, Durability: row.Durability, MaxDurability: row.MaxDurability,
		EnchantLevel: row.EnchantLevel, StarLevel: row.StarLevel, ColorCode: row.ColorCode, Properties: row.Properties,
	}, nil
}

func keptPet(raw []byte) (*pet.Pet, error) {
	if raw == nil {
		return nil, nil
	}
	var row keptPetRow
	if err := json.Unmarshal(raw, &row); err != nil {
		return nil, fmt.Errorf("read a kept pet: %w", err)
	}
	if row.Property == nil {
		row.Property = make(map[string]any)
	}
	return &pet.Pet{
		ID: row.ID, TemplateID: row.TemplateID, Name: row.Name, Level: row.Level, Experience: row.Experience,
		AptStrength: row.AptStrength, AptAgility: row.AptAgility, AptStamina: row.AptStamina, AptIntelligence: row.AptIntelligence, AptEnergy: row.AptEnergy,
		AptStrengthEx: row.AptStrengthEx, AptAgilityEx: row.AptAgilityEx, AptStaminaEx: row.AptStaminaEx, AptIntelligenceEx: row.AptIntelligenceEx, AptEnergyEx: row.AptEnergyEx,
		GrowRate: row.GrowRate, GrowRateAdd: row.GrowRateAdd, UpgradeNum: row.UpgradeNum, EvolutionLv: row.EvolutionLv, Element: row.Element,
		CurrentHP: row.CurrentHP, CurrentMP: row.CurrentMP, MaxHP: row.MaxHP, MaxMP: row.MaxMP, Life: pet.MaxLife,
		AttrPoints: row.AttrPoints, MaxAttrPoints: row.MaxAttrPoints, DistributedAttrPoints: row.DistributedAttrPoints, Property: row.Property,
	}, nil
}
