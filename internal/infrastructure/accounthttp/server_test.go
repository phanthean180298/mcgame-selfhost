// Tests for the account pages: cross-site posts, error texts and what is echoed back.
package accounthttp

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/application/account"
	pkgerrors "mcgame-server/pkg/errors"
)

type fakeAccounts struct {
	err    error
	ip     string
	closed bool
}

func (f *fakeAccounts) StartRegistration(_ context.Context, _ account.Registration, ip string) (string, error) {
	f.ip = ip
	return "the-token", f.err
}
func (f *fakeAccounts) ConfirmRegistration(context.Context, string, string) (string, error) {
	return "hocsinh1", f.err
}
func (f *fakeAccounts) StartReset(context.Context, string, string, string) (string, error) {
	return "the-token", f.err
}
func (f *fakeAccounts) ConfirmReset(context.Context, string, string, string) error { return f.err }
func (f *fakeAccounts) ChangePassword(context.Context, string, string, string, string) error {
	return f.err
}
func (f *fakeAccounts) SignOutEverywhere(context.Context, string, string, string) error { return f.err }

func (f *fakeAccounts) PersonalData(context.Context, string, string, string) ([]byte, error) {
	return []byte(`{"identity":null}`), f.err
}
func (f *fakeAccounts) Close(context.Context, string, string, string) error {
	f.closed = true
	return f.err
}

func ageRating() string { return "16+" }

func post(t *testing.T, accounts *fakeAccounts, path, site string, form url.Values) *httptest.ResponseRecorder {
	t.Helper()
	server, err := NewServer("", accounts, ageRating, zap.NewNop())
	if err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest(http.MethodPost, path, strings.NewReader(form.Encode()))
	request.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	request.Header.Set("Sec-Fetch-Site", site)
	request.Header.Set("X-Real-IP", "203.0.113.9")
	request.RemoteAddr = "172.18.0.5:40000"
	response := httptest.NewRecorder()
	server.http.Handler.ServeHTTP(response, request)
	return response
}

var registration = url.Values{
	"username": {`x"><script>`}, "new_password": {"mat-khau-tot"}, "repeat": {"mat-khau-tot"}, "phone": {"0912345678"},
}

func TestRegister_MovesToTheCodeStepWithTheRealAddress(t *testing.T) {
	accounts := &fakeAccounts{}
	response := post(t, accounts, "/account/register", "same-origin", registration)
	if response.Code != http.StatusOK || !strings.Contains(response.Body.String(), `value="the-token"`) {
		t.Fatalf("%d %s", response.Code, response.Body)
	}
	if accounts.ip != "203.0.113.9" {
		t.Fatalf("address = %q", accounts.ip)
	}
}

func TestRegister_RefusesCrossSitePost(t *testing.T) {
	if got := post(t, &fakeAccounts{}, "/account/register", "cross-site", registration).Code; got != http.StatusForbidden {
		t.Fatalf("status = %d", got)
	}
}

func TestFailure_EscapesInputAndNeverEchoesPasswords(t *testing.T) {
	response := post(t, &fakeAccounts{err: account.ErrUsername}, "/account/register", "same-origin", registration)
	body := response.Body.String()
	if response.Code != http.StatusBadRequest || strings.Contains(body, "<script>") || strings.Contains(body, "mat-khau-tot") {
		t.Fatalf("%d %s", response.Code, body)
	}
}

func TestSignOut_ShowsLockout(t *testing.T) {
	response := post(t, &fakeAccounts{err: pkgerrors.ErrTooManyAttempts}, "/account/signout", "same-origin", url.Values{"username": {"a"}, "password": {"b"}})
	if response.Code != http.StatusTooManyRequests || !strings.Contains(response.Body.String(), "quá nhiều lần") {
		t.Fatalf("%d %s", response.Code, response.Body)
	}
}

func TestChangePassword_RefusesDifferentRepeat(t *testing.T) {
	form := url.Values{"username": {"a"}, "password": {"b"}, "new_password": {"one-password"}, "repeat": {"other"}}
	if got := post(t, &fakeAccounts{}, "/account/password", "same-origin", form).Code; got != http.StatusBadRequest {
		t.Fatalf("status = %d", got)
	}
}

func TestDocuments_ShowDraftNoticeAndAgeRating(t *testing.T) {
	server, err := NewServer("", &fakeAccounts{}, ageRating, zap.NewNop())
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range documentNames {
		response := httptest.NewRecorder()
		server.http.Handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/account/"+name, nil))
		body := response.Body.String()
		if response.Code != http.StatusOK || !strings.Contains(body, "Bản nháp") || !strings.Contains(body, "16&#43;") || !strings.Contains(body, "<li>") {
			t.Fatalf("%s: %d %s", name, response.Code, body)
		}
	}
}

func TestRegister_ConsentIsNotTickedInAdvance(t *testing.T) {
	server, _ := NewServer("", &fakeAccounts{}, ageRating, zap.NewNop())
	response := httptest.NewRecorder()
	server.http.Handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/account/register", nil))
	body := response.Body.String()
	if !strings.Contains(body, `name="accept" type="checkbox"`) || strings.Contains(body, "checked") {
		t.Fatal(body)
	}
}

func TestClose_NeedsTheTick(t *testing.T) {
	accounts := &fakeAccounts{}
	form := url.Values{"username": {"a"}, "password": {"b"}}
	if got := post(t, accounts, "/account/close", "same-origin", form).Code; got != http.StatusBadRequest || accounts.closed {
		t.Fatalf("status %d, closed %v", got, accounts.closed)
	}
	form.Set("sure", "yes")
	if got := post(t, accounts, "/account/close", "same-origin", form).Code; got != http.StatusOK || !accounts.closed {
		t.Fatalf("status %d, closed %v", got, accounts.closed)
	}
}

func TestData_IsADownload(t *testing.T) {
	form := url.Values{"username": {"a"}, "password": {"b"}}
	response := post(t, &fakeAccounts{}, "/account/data", "same-origin", form)
	if !strings.HasPrefix(response.Header().Get("Content-Disposition"), "attachment") || response.Header().Get("Cache-Control") != "no-store" {
		t.Fatal(response.Header())
	}
	if got := post(t, &fakeAccounts{err: pkgerrors.ErrInvalidCredentials}, "/account/data", "same-origin", form).Code; got != http.StatusUnauthorized {
		t.Fatalf("status = %d", got)
	}
}
