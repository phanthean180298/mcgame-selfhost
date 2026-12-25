// Class and couple skill books. The skill is learned first and the book is spent after it by the item
// service; a refusal says why and leaves the book in the bag.
package item

import (
	"errors"

	appskill "mcgame-server/internal/application/skill"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

func (h *Handler) learnFromSkillBook(ctx *rtmp.RPCContext, characterID int64, book *domainitem.Item) (*pendingBookUse, interface{}, bool) {
	if h.skillService == nil {
		return nil, rtmp.ErrorToResponse(pkgerrors.ErrSystemError), true
	}
	learned, err := h.skillService.LearnSkillByBook(ctx.Context, characterID, book.TemplateID)
	if err != nil {
		note, known := skillBookRefusal(err)
		if !known {
			return nil, rtmp.ErrorToResponse(err), true
		}
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", note)
		return nil, nil, true
	}
	return &pendingBookUse{
		lifeSkillEntryID:    learned.ID,
		lifeSkillTemplateID: learned.SkillID,
	}, nil, false
}

func skillBookRefusal(err error) (string, bool) {
	switch {
	case errors.Is(err, appskill.ErrSkillAlreadyLearned):
		return "Bạn đã học kỹ năng này.", true
	case errors.Is(err, pkgerrors.ErrInsufficientLevel):
		return "Cấp độ không đủ!", true
	case errors.Is(err, pkgerrors.ErrInvalidInput):
		return "Sách này không dành cho phái của bạn.", true
	default:
		return "", false
	}
}
