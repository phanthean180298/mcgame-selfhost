package support

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/application/mail"
)

type fakeStore struct{ kind, message, reported string }

func (f *fakeStore) Create(_ context.Context, _ int64, kind, message, reported string) error {
	if kind == KindReport && reported != "Kẻ Xấu" {
		return ErrNoTarget
	}
	f.kind, f.message, f.reported = kind, message, reported
	return nil
}

func (f *fakeStore) Answer(context.Context, int64, string, string) (mail.Delivery, error) {
	return mail.Delivery{MailID: 5, RecipientID: 1}, nil
}

type fakeMailer struct{ sent int }

func (f *fakeMailer) Announce(context.Context, mail.Delivery) { f.sent++ }

func TestFromChat(t *testing.T) {
	for raw, want := range map[string]struct {
		handled bool
		err     error
		store   fakeStore
	}{
		`<FONT COLOR="#FF0000">/gm mất đồ</FONT>`: {true, nil, fakeStore{KindQuestion, "mất đồ", ""}},
		"/baocao Kẻ Xấu chửi bậy ở làng":          {true, nil, fakeStore{KindReport, "chửi bậy ở làng", "Kẻ Xấu"}},
		"/baocao AiĐó chửi bậy":                   {true, ErrNoTarget, fakeStore{}},
		"/gm":                                     {true, ErrEmpty, fakeStore{}},
		"/baocao An":                              {true, ErrEmpty, fakeStore{}},
		"xin chào /gm":                            {false, nil, fakeStore{}},
		"/gmail":                                  {false, nil, fakeStore{}},
	} {
		store := &fakeStore{}
		handled, err := NewService(store, &fakeMailer{}).FromChat(context.Background(), 1, raw)
		if handled != want.handled || !errors.Is(err, want.err) || *store != want.store {
			t.Errorf("%q: handled %v, err %v, stored %+v", raw, handled, err, *store)
		}
	}
}

func TestAnswer_SendsAMail(t *testing.T) {
	mailer := &fakeMailer{}
	service := NewService(&fakeStore{}, mailer)
	if err := service.Answer(context.Background(), 1, "  ", "a"); !errors.Is(err, ErrEmpty) || mailer.sent != 0 {
		t.Fatalf("empty answer: %v", err)
	}
	if err := service.Answer(context.Background(), 1, "Đã xử lý", "a"); err != nil || mailer.sent != 1 {
		t.Fatalf("answer: %v, sent %d", err, mailer.sent)
	}
}
