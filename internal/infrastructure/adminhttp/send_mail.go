// System mail from the dashboard to a list of players or to everyone. The request only stores the
// mail; the server delivers it in the background. The same reference is never sent twice.
package adminhttp

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"

	"go.uber.org/zap"

	appmail "mcgame-server/internal/application/mail"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	mailToEveryone = "all"
	mailToList     = "list"
)

type MailSender interface {
	SendCampaign(ctx context.Context, campaign appmail.Campaign, toEveryone bool) (id int64, created bool, err error)
}

type sendMailRequest struct {
	Reference       string  `json:"reference"`
	Audience        string  `json:"audience"`
	CharacterIDs    []int64 `json:"characterIds"`
	Subject         string  `json:"subject"`
	Text            string  `json:"text"`
	Money           int64   `json:"money"`
	Gold            int64   `json:"gold"`
	ItemID          int     `json:"itemId"`
	TemplateTableID int     `json:"templateTableId"`
	Count           int     `json:"count"`
	IsBound         *bool   `json:"isBound"`
}

type sendMailResponse struct {
	OK      bool  `json:"ok"`
	ID      int64 `json:"id"`
	Created bool  `json:"created"`
}

func (s *Server) SetMailSender(sender MailSender) {
	s.mailSender = sender
}

func (s *Server) handleSendMail(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var req sendMailRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: "invalid JSON body"})
		return
	}
	if req.Audience != mailToEveryone && req.Audience != mailToList {
		s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: "audience must be all or list"})
		return
	}
	if s.mailSender == nil || s.templateProvider == nil {
		s.writeJSON(w, http.StatusServiceUnavailable, adminErrorResponse{OK: false, Message: "mail is not available"})
		return
	}

	campaign := req.campaign(adminActor(r))
	if req.ItemID != 0 {
		template, err := s.resolveSendItemTemplate(req.ItemID, req.TemplateTableID)
		if err != nil {
			s.refuseMail(w, err)
			return
		}
		campaign.ItemType = template.ItemType
	}
	id, created, err := s.mailSender.SendCampaign(r.Context(), campaign, req.Audience == mailToEveryone)
	if err != nil {
		s.refuseMail(w, err)
		return
	}
	s.writeJSON(w, http.StatusOK, sendMailResponse{OK: true, ID: id, Created: created})
}

func (req sendMailRequest) campaign(actor string) appmail.Campaign {
	return appmail.Campaign{
		Reference: req.Reference, Subject: req.Subject, Text: req.Text, Money: req.Money, Gold: req.Gold,
		TemplateID: req.ItemID, StackCount: req.Count, IsBound: req.IsBound == nil || *req.IsBound,
		RecipientIDs: req.CharacterIDs, CreatedBy: actor,
	}
}

func (s *Server) refuseMail(w http.ResponseWriter, err error) {
	for _, known := range []error{
		appmail.ErrInvalidText, appmail.ErrInvalidGift, appmail.ErrNoRecipients,
		pkgerrors.ErrItemNotFound, pkgerrors.ErrInvalidInput,
	} {
		if errors.Is(err, known) {
			s.writeJSON(w, http.StatusBadRequest, adminErrorResponse{OK: false, Message: err.Error()})
			return
		}
	}
	s.logger.Error("system mail not stored", zap.Error(err))
	s.writeJSON(w, http.StatusInternalServerError, adminErrorResponse{OK: false, Message: "failed to store the mail"})
}
