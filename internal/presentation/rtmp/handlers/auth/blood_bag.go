// The sign-in payload carries what is left in the blood bag.
package auth

import "context"

type BloodBagReader interface {
	Text(ctx context.Context, charID int64) string
}

func (h *Handler) SetBloodBag(reader BloodBagReader) {
	h.bloodBag = reader
}

func (h *Handler) bloodBagText(ctx context.Context, charID int64) string {
	if h.bloodBag == nil {
		return "|0|0|0|0"
	}
	return h.bloodBag.Text(ctx, charID)
}
