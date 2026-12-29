// What a player puts into a mail, read from the writing page (MailManagerPanel.addMail): "money" and
// "gold" are given, "codMoney" and "codGold" are asked for when codFlag is 1, "id" and "type" name a
// thing of the bag or a pet. Everything needs the switch of trade, money also that of gold transfer.
package mail

import (
	"context"
	"math"

	appmail "mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/grant"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
)

const (
	tableBagSlot   = 9
	tablePet       = 39
	cashOnDelivery = 1
)

type PetBook interface {
	GetPetDetail(ctx context.Context, charID int64, petID int64) (*domainpet.Pet, error)
	Describe(ctx context.Context, p *domainpet.Pet) map[string]interface{}
}

func (h *Handler) SetPets(pets PetBook) {
	h.pets = pets
}

func (h *Handler) SetFeatures(isEnabled func(name string) bool) {
	h.isEnabled = isEnabled
}

func parseParcel(payload map[string]interface{}) (appmail.Parcel, error) {
	var parcel appmail.Parcel
	flag, okFlag := parseAmount(payload["codFlag"])
	table, okTable := parseAmount(payload["type"])
	id, okID := parseAmount(payload["id"])
	money, okMoney := parseAmount(payload["money"])
	gold, okGold := parseAmount(payload["gold"])
	codMoney, okCodMoney := parseAmount(payload["codMoney"])
	codGold, okCodGold := parseAmount(payload["codGold"])
	if !okFlag || !okTable || !okID || !okMoney || !okGold || !okCodMoney || !okCodGold {
		return parcel, appmail.ErrInvalidGift
	}
	parcel.Money, parcel.Gold = money, gold
	if flag == cashOnDelivery {
		parcel.CodMoney, parcel.CodGold = codMoney, codGold
	}
	if id > 0 {
		switch table {
		case tableBagSlot:
			parcel.ItemID = id
		case tablePet:
			parcel.PetID = id
		default:
			return appmail.Parcel{}, appmail.ErrInvalidGift
		}
	}
	return parcel, nil
}

func parseAmount(value interface{}) (int64, bool) {
	if value == nil {
		return 0, true
	}
	number, ok := value.(float64)
	if !ok || math.IsNaN(number) || number != math.Trunc(number) || number > maxExactInteger {
		return 0, false
	}
	return int64(max(number, 0)), true
}

func (h *Handler) maySend(parcel appmail.Parcel) bool {
	if parcel == (appmail.Parcel{}) {
		return true
	}
	hasMoney := parcel.Money > 0 || parcel.Gold > 0 || parcel.CodMoney > 0 || parcel.CodGold > 0
	return h.isEnabled != nil && h.isEnabled("trade") && (!hasMoney || h.isEnabled("gold_transfer"))
}

func (h *Handler) sendMail(ctx *rtmp.RPCContext, recipient, subject, text string, parcel appmail.Parcel) (*appmail.Sent, error) {
	senderID := characterID(ctx)
	if parcel == (appmail.Parcel{}) {
		return h.mails.Send(ctx.Context, senderID, recipient, subject, text)
	}
	sent, taken, err := h.mails.SendParcel(ctx.Context, senderID, recipient, subject, text, parcel)
	if err != nil {
		return nil, err
	}
	h.showTaken(ctx, parcel, taken)
	return sent, nil
}

func (h *Handler) showTaken(ctx *rtmp.RPCContext, parcel appmail.Parcel, taken *grant.Taken) {
	if taken.Item != nil {
		h.send(ctx, "onDelCharactorSlot", float64(taken.Item.ID), float64(taken.Item.CalculateSID()))
	}
	if taken.Pet != nil {
		h.send(ctx, "onDelPet", float64(taken.Pet.ID))
	}
	h.showMoney(ctx, "money", -parcel.Money, taken.Money)
	h.showMoney(ctx, "gold", -parcel.Gold, taken.Gold)
}

func (h *Handler) showClaimed(ctx *rtmp.RPCContext, mail *appmail.Mail, outcome *grant.Outcome) {
	for _, it := range outcome.Items {
		h.send(ctx, "onAddCharactorSlot", h.items.BuildClientItemDTO(it))
	}
	if outcome.Pet != nil && h.pets != nil {
		one, err := h.pets.GetPetDetail(ctx.Context, characterID(ctx), outcome.Pet.ID)
		if err != nil {
			h.logFailure("onAddPet", err)
		} else {
			h.send(ctx, "onAddPet", one.ToDTO())
		}
	}
	h.showMoney(ctx, "money", mail.Money-mail.CodMoney, outcome.Money)
	h.showMoney(ctx, "gold", mail.Gold-mail.CodGold, outcome.Gold)
}

func (h *Handler) showMoney(ctx *rtmp.RPCContext, kind string, change, now int64) {
	if change != 0 {
		h.send(ctx, "onAddMoney", float64(characterID(ctx)), kind, float64(change), float64(now))
	}
}

func (h *Handler) describe(ctx context.Context, m *appmail.Mail) map[string]interface{} {
	row := toClient(m)
	if m.Claimed {
		return row
	}
	if m.Kept.Item != nil {
		row["thing"] = h.items.BuildClientItemDTO(m.Kept.Item)
	}
	if m.Kept.Pet != nil && h.pets != nil {
		row["pet"] = h.pets.Describe(ctx, m.Kept.Pet)
	}
	return row
}
