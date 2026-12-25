// The share of the table becomes a cost only where the text names none, and the partner is read from the marriage.
package combat

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/domain/marriage"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func TestSkillWithoutEffectCostsNoShare(t *testing.T) {
	cases := map[string]struct {
		skill models.SkillTemplate
		buff  *models.BuffTemplate
		share float64
	}{
		"no size in the data": {models.SkillTemplate{Type: 6, UseHP: 0.6, UseMP: 0.6, Description: "Tăng cao tốc độ cho mục tiêu."}, nil, 0},
		"a state": {models.SkillTemplate{Type: 6, UseHP: 0.6, UseMP: 0.6, BuffRound: 2, Description: "Tăng tốc độ."},
			&models.BuffTemplate{Kind: 3, Prop1: 11, PropNum1: 10, PercentFlag: 1, Description: "Tăng 10% tốc độ"}, 60},
		"an attack": {models.SkillTemplate{Type: 1, UseHP: 0.6, UseMP: 0.6, Description: "Hãy dùng cơn giận dữ của ta"}, nil, 60},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			rule := buildSkillInfoFromGamedata(&c.skill, c.buff).Rule
			if rule.ShareHP != c.share || rule.ShareMP != c.share || rule.NeedHP != c.share {
				t.Fatalf("rule = %+v, want share %v", *rule, c.share)
			}
		})
	}
}

func TestTableCosts(t *testing.T) {
	cases := map[string]struct {
		skill                            models.SkillTemplate
		shareMP, costMP, shareHP, costHP float64
		points                           int
		couple                           bool
	}{
		"couple heal": {models.SkillTemplate{Type: 5, CodeName: "SKILL463101", UseMP: 0.3, Description: "Khôi phục HP của người yêu trong lúc chiến đấu, \n lượng HP khôi phục bằng 10% giới hạn HP của \n mục tiêu"}, 30, 0, 0, 0, 0, true},
		"text counts": {models.SkillTemplate{Type: 6, UseMP: 0.6, Description: "Tiêu hao 60% giới hạn MP để tạo ra thuẫn hấp thu 3 lần sát thương ma pháp"}, 0, 60, 0, 0, 0, false},
		"points":      {models.SkillTemplate{Type: 1, UseMP: 40, UseHP: 0.05, Description: "Gây 100% sát thương vật lý"}, 0, 0, 5, 0, 40, false},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			info := buildSkillInfoFromGamedata(&c.skill, nil)
			r := info.Rule
			if r.ShareMP != c.shareMP || r.CostMP != c.costMP || r.ShareHP != c.shareHP || r.CostHP != c.costHP || info.Template.MPCost != c.points || info.OnlyPartner != c.couple {
				t.Fatalf("rule = %+v, points %d, couple %v", *r, info.Template.MPCost, info.OnlyPartner)
			}
		})
	}
}

type marriageBook struct {
	record *marriage.MarriageRecord
	err    error
}

func (m marriageBook) FindByPartner(context.Context, int64) (*marriage.MarriageRecord, error) {
	return m.record, m.err
}

func TestPartnerOf(t *testing.T) {
	couple := &marriage.MarriageRecord{Partner1ID: 7, Partner2ID: 8}
	cases := map[string]struct {
		book Marriages
		who  int64
		want int64
	}{
		"first":      {marriageBook{record: couple}, 7, 8},
		"second":     {marriageBook{record: couple}, 8, 7},
		"single":     {marriageBook{err: pkgerrors.ErrNotFound}, 7, 0},
		"unreadable": {marriageBook{err: errors.New("down")}, 7, 0},
		"not wired":  {nil, 7, 0},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			service := &Service{logger: zap.NewNop(), marriages: c.book}
			if got := service.partnerOf(context.Background(), c.who); got != c.want {
				t.Fatalf("partner = %d, want %d", got, c.want)
			}
		})
	}
}
