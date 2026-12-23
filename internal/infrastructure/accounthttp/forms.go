// The forms shown on the account pages and the handlers of each step.
package accounthttp

import (
	"bytes"
	"errors"
	"net/http"

	"go.uber.org/zap"

	"mcgame-server/internal/application/account"
	pkgerrors "mcgame-server/pkg/errors"
)

type field struct {
	Name, Label, Type, Autocomplete, Hint string
	Optional                              bool
	Value                                 string
}

type form struct {
	Title, Intro, Action, Submit string
	Fields                       []field
}

type view struct {
	Form    form
	Token   string
	Problem string
	Done    string
}

var (
	usernameField = field{Name: "username", Label: "Tên tài khoản", Type: "text", Autocomplete: "username"}
	phoneField    = field{Name: "phone", Label: "Số điện thoại", Type: "tel", Autocomplete: "tel", Hint: "Số di động Việt Nam, dùng để nhận mã và lấy lại mật khẩu."}
	codeField     = field{Name: "code", Label: "Mã 6 số trong tin nhắn", Type: "text", Autocomplete: "one-time-code", Hint: "Mã có hiệu lực 5 phút."}
	oldPassword   = field{Name: "password", Label: "Mật khẩu hiện tại", Type: "password", Autocomplete: "current-password"}
	newPassword   = field{Name: "new_password", Label: "Mật khẩu mới", Type: "password", Autocomplete: "new-password", Hint: "Từ 8 đến 64 ký tự, không trùng tên tài khoản."}
	repeatField   = field{Name: "repeat", Label: "Nhập lại mật khẩu", Type: "password", Autocomplete: "new-password"}
)

var registerForm = form{
	Title: "Đăng ký tài khoản", Intro: "Tạo tài khoản để vào game.", Action: "/account/register", Submit: "Gửi mã xác nhận",
	Fields: []field{
		{Name: "username", Label: "Tên tài khoản", Type: "text", Autocomplete: "username", Hint: "4 đến 20 ký tự: chữ thường, số, dấu gạch dưới. Bắt đầu bằng chữ."},
		{Name: "new_password", Label: "Mật khẩu", Type: "password", Autocomplete: "new-password", Hint: newPassword.Hint},
		repeatField, phoneField,
		{Name: "email", Label: "Email", Type: "email", Autocomplete: "email", Optional: true},
	},
}

var confirmRegisterForm = form{
	Title: "Nhập mã xác nhận", Intro: "Chúng tôi vừa gửi mã tới số điện thoại của bạn.", Action: "/account/register/confirm", Submit: "Tạo tài khoản",
	Fields: []field{codeField},
}

var forgotForm = form{
	Title: "Quên mật khẩu", Intro: "Nhập tên tài khoản và số điện thoại đã đăng ký.", Action: "/account/forgot", Submit: "Gửi mã xác nhận",
	Fields: []field{usernameField, phoneField},
}

var confirmForgotForm = form{
	Title: "Đặt mật khẩu mới", Intro: "Nếu tên tài khoản và số điện thoại khớp nhau, mã xác nhận đã được gửi.", Action: "/account/forgot/confirm", Submit: "Đổi mật khẩu",
	Fields: []field{codeField, newPassword, repeatField},
}

var passwordForm = form{
	Title: "Đổi mật khẩu", Intro: "Sau khi đổi, mọi thiết bị đang chơi sẽ bị đăng xuất.", Action: "/account/password", Submit: "Đổi mật khẩu",
	Fields: []field{usernameField, oldPassword, newPassword, repeatField},
}

var signOutForm = form{
	Title: "Đăng xuất mọi nơi", Intro: "Ngắt mọi thiết bị đang chơi bằng tài khoản này.", Action: "/account/signout", Submit: "Đăng xuất mọi nơi",
	Fields: []field{usernameField, oldPassword},
}

var forms = map[string]form{
	"register": registerForm, "forgot": forgotForm, "password": passwordForm, "signout": signOutForm,
}

var errRepeat = errors.New("passwords differ")

var problems = []struct {
	err    error
	status int
	text   string
}{
	{errRepeat, http.StatusBadRequest, "Hai mật khẩu không giống nhau."},
	{account.ErrUsername, http.StatusBadRequest, "Tên tài khoản không hợp lệ."},
	{account.ErrPassword, http.StatusBadRequest, "Mật khẩu cần từ 8 đến 64 ký tự và không trùng tên tài khoản."},
	{account.ErrEmail, http.StatusBadRequest, "Email không hợp lệ."},
	{account.ErrPhone, http.StatusBadRequest, "Số điện thoại di động Việt Nam không hợp lệ."},
	{account.ErrTaken, http.StatusConflict, "Tên tài khoản hoặc số điện thoại đã được dùng."},
	{account.ErrCode, http.StatusBadRequest, "Mã sai hoặc đã hết hạn. Nếu nhập sai quá 5 lần, hãy xin mã mới."},
	{account.ErrTooManyCodes, http.StatusTooManyRequests, "Bạn đã xin mã quá nhiều lần. Hãy thử lại sau."},
	{pkgerrors.ErrInvalidCredentials, http.StatusUnauthorized, "Sai tên tài khoản hoặc mật khẩu."},
	{pkgerrors.ErrTooManyAttempts, http.StatusTooManyRequests, "Nhập sai quá nhiều lần. Hãy thử lại sau ít phút."},
	{pkgerrors.ErrAccountBanned, http.StatusForbidden, "Tài khoản đang bị khóa."},
}

func (s *Server) render(w http.ResponseWriter, status int, v view) {
	var page bytes.Buffer
	if err := s.page.Execute(&page, v); err != nil {
		s.logger.Error("Account page failed", zap.Error(err))
		http.Error(w, "Lỗi hệ thống", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(status)
	_, _ = page.WriteTo(w)
}

func (s *Server) fail(w http.ResponseWriter, r *http.Request, v view, err error) {
	filled := make([]field, len(v.Form.Fields))
	for i, f := range v.Form.Fields {
		if f.Type != "password" && f.Name != codeField.Name {
			f.Value = r.PostFormValue(f.Name)
		}
		filled[i] = f
	}
	v.Form.Fields = filled
	for _, problem := range problems {
		if errors.Is(err, problem.err) {
			v.Problem = problem.text
			s.render(w, problem.status, v)
			return
		}
	}
	s.logger.Error("Account request failed", zap.String("path", r.URL.Path), zap.Error(err))
	v.Problem = "Hệ thống đang gặp lỗi. Hãy thử lại sau."
	s.render(w, http.StatusInternalServerError, v)
}

func (s *Server) register(w http.ResponseWriter, r *http.Request) {
	input := account.Registration{
		Username: r.PostFormValue("username"), Password: r.PostFormValue("new_password"),
		Email: r.PostFormValue("email"), Phone: r.PostFormValue("phone"),
	}
	if input.Password != r.PostFormValue("repeat") {
		s.fail(w, r, view{Form: registerForm}, errRepeat)
		return
	}
	token, err := s.accounts.StartRegistration(r.Context(), input, clientIP(r))
	if err != nil {
		s.fail(w, r, view{Form: registerForm}, err)
		return
	}
	s.render(w, http.StatusOK, view{Form: confirmRegisterForm, Token: token})
}

func (s *Server) confirmRegister(w http.ResponseWriter, r *http.Request) {
	token := r.PostFormValue("token")
	username, err := s.accounts.ConfirmRegistration(r.Context(), token, r.PostFormValue("code"))
	if err != nil {
		s.fail(w, r, view{Form: confirmRegisterForm, Token: token}, err)
		return
	}
	s.render(w, http.StatusOK, view{Form: confirmRegisterForm, Done: "Đã tạo tài khoản " + username + ". Bạn có thể vào game ngay."})
}

func (s *Server) forgot(w http.ResponseWriter, r *http.Request) {
	token, err := s.accounts.StartReset(r.Context(), r.PostFormValue("username"), r.PostFormValue("phone"), clientIP(r))
	if err != nil {
		s.fail(w, r, view{Form: forgotForm}, err)
		return
	}
	s.render(w, http.StatusOK, view{Form: confirmForgotForm, Token: token})
}

func (s *Server) confirmForgot(w http.ResponseWriter, r *http.Request) {
	token, password := r.PostFormValue("token"), r.PostFormValue("new_password")
	err := errRepeat
	if password == r.PostFormValue("repeat") {
		err = s.accounts.ConfirmReset(r.Context(), token, r.PostFormValue("code"), password)
	}
	s.finish(w, r, view{Form: confirmForgotForm, Token: token, Done: "Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới."}, err)
}

func (s *Server) changePassword(w http.ResponseWriter, r *http.Request) {
	password := r.PostFormValue("new_password")
	err := errRepeat
	if password == r.PostFormValue("repeat") {
		err = s.accounts.ChangePassword(r.Context(), r.PostFormValue("username"), r.PostFormValue("password"), password, clientIP(r))
	}
	s.finish(w, r, view{Form: passwordForm, Done: "Đã đổi mật khẩu và đăng xuất mọi thiết bị."}, err)
}

func (s *Server) signOut(w http.ResponseWriter, r *http.Request) {
	err := s.accounts.SignOutEverywhere(r.Context(), r.PostFormValue("username"), r.PostFormValue("password"), clientIP(r))
	s.finish(w, r, view{Form: signOutForm, Done: "Đã đăng xuất mọi thiết bị."}, err)
}

func (s *Server) finish(w http.ResponseWriter, r *http.Request, v view, err error) {
	if err != nil {
		v.Done = ""
		s.fail(w, r, v, err)
		return
	}
	s.render(w, http.StatusOK, v)
}
