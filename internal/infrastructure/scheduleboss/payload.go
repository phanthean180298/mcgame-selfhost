// Open-sourced by BaoLT

// AMF payload builder for onNpcOn, sourcing pos/resCode from gamedata.Manager.
package scheduleboss

import (
	domainsb "mcgame-server/internal/domain/scheduleboss"
	"mcgame-server/internal/gamedata/models"
)

type NPCTemplateGetter interface {
	GetNPC(id int) *models.NpcTemplate
}

type PayloadBuilder struct {
	npcs NPCTemplateGetter
}

func NewPayloadBuilder(npcs NPCTemplateGetter) *PayloadBuilder {
	return &PayloadBuilder{npcs: npcs}
}

func (b *PayloadBuilder) BuildBossOn(cfg domainsb.BossConfig) map[string]any {
	out := map[string]any{
		"id":   cfg.NID,
		"nid":  cfg.NID,
		"name": cfg.Name,
	}
	if b == nil || b.npcs == nil {
		return out
	}
	tpl := b.npcs.GetNPC(cfg.NID)
	if tpl == nil {
		return out
	}
	out["x"] = int(tpl.PosX)
	out["y"] = int(tpl.PosY)
	out["resCode"] = int64(tpl.ResCode)
	return out
}
