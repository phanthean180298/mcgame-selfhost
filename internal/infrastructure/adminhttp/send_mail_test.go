// Tests for the system mail endpoint.
package adminhttp

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"go.uber.org/zap"

	appmail "mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

type fakeMailSender struct {
	campaign   appmail.Campaign
	toEveryone bool
	calls      int
	err        error
}

func (f *fakeMailSender) SendCampaign(_ context.Context, campaign appmail.Campaign, toEveryone bool) (int64, bool, error) {
	f.campaign, f.toEveryone = campaign, toEveryone
	f.calls++
	return 9, true, f.err
}

type fakeTemplates struct{}

func (fakeTemplates) GetEquipmentTemplate(id int) *models.EquiptTemplateTemplate {
	if id != 5 {
		return nil
	}
	return &models.EquiptTemplateTemplate{}
}

func (fakeTemplates) GetItemTemplate(int) *models.ItemTemplateTemplate { return nil }

func postMail(sender *fakeMailSender, body string) int {
	server := &Server{logger: zap.NewNop(), mailSender: sender, templateProvider: fakeTemplates{}}
	request := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	request.Header.Set("X-Admin-User", "gm@example.test")
	response := httptest.NewRecorder()
	server.handleSendMail(response, request)
	return response.Code
}

func TestSendMail_PassesTheRequestOn(t *testing.T) {
	sender := &fakeMailSender{}
	code := postMail(sender, `{"reference":"r1","audience":"list","characterIds":[3],"subject":"s","text":"t","money":5,"itemId":5,"templateTableId":19,"count":2}`)
	if code != http.StatusOK || sender.toEveryone {
		t.Fatalf("code = %d, toEveryone = %v", code, sender.toEveryone)
	}
	got := sender.campaign
	if got.ItemType != item.ItemTypeEquipment || got.StackCount != 2 || got.Money != 5 || !got.IsBound || got.CreatedBy != "gm@example.test" {
		t.Fatalf("campaign %+v", got)
	}
}

func TestSendMail_Refuses(t *testing.T) {
	for name, tc := range map[string]struct {
		body string
		err  error
		code int
	}{
		"no audience":     {`{"subject":"s"}`, nil, http.StatusBadRequest},
		"unknown item":    {`{"audience":"all","itemId":77}`, nil, http.StatusBadRequest},
		"fractional":      {`{"audience":"all","money":1.5}`, nil, http.StatusBadRequest},
		"invalid gift":    {`{"audience":"all"}`, appmail.ErrInvalidGift, http.StatusBadRequest},
		"database failed": {`{"audience":"all"}`, context.DeadlineExceeded, http.StatusInternalServerError},
	} {
		if code := postMail(&fakeMailSender{err: tc.err}, tc.body); code != tc.code {
			t.Errorf("%s: code = %d, want %d", name, code, tc.code)
		}
	}
}
