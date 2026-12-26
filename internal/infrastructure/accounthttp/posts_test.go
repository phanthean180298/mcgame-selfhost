package accounthttp

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"go.uber.org/zap"
)

type fakePosts struct {
	asked int
	err   error
}

func (f *fakePosts) PublishedPosts(_ context.Context, _, slug string, _, _ int) ([]byte, error) {
	f.asked++
	switch slug {
	case "":
		return []byte(`[{"slug":"mo-cua"}]`), f.err
	case "mo-cua":
		return []byte(`[{"slug":"mo-cua","html":"<p>x</p>"}]`), f.err
	}
	return []byte("[]"), f.err
}

func getPosts(t *testing.T, server *Server, method, path string) *httptest.ResponseRecorder {
	t.Helper()
	response := httptest.NewRecorder()
	server.http.Handler.ServeHTTP(response, httptest.NewRequest(method, path, nil))
	return response
}

func TestPosts(t *testing.T) {
	server, err := NewServer("", &fakeAccounts{}, ageRating, zap.NewNop())
	if err != nil {
		t.Fatal(err)
	}
	if got := getPosts(t, server, http.MethodGet, "/site/posts"); got.Code != http.StatusServiceUnavailable {
		t.Fatalf("without a source: %d", got.Code)
	}
	source := &fakePosts{}
	server.SetPosts(source)
	for path, want := range map[string]struct {
		code int
		body string
	}{
		"/site/posts":                {200, `[{"slug":"mo-cua"}]`},
		"/site/posts?kind=news":      {200, `[{"slug":"mo-cua"}]`},
		"/site/posts/mo-cua":         {200, `{"slug":"mo-cua","html":"<p>x</p>"}`},
		"/site/posts/ban-nhap":       {404, ""},
		"/site/posts/A_b":            {404, ""},
		"/site/posts?kind=draft":     {400, ""},
		"/site/posts?page=-1":        {400, ""},
		"/site/posts?page=999999999": {400, ""},
	} {
		got := getPosts(t, server, http.MethodGet, path)
		if got.Code != want.code || (want.body != "" && got.Body.String() != want.body) {
			t.Errorf("%s: %d %s", path, got.Code, got.Body)
		}
	}
	before := source.asked
	for range 50 {
		getPosts(t, server, http.MethodGet, "/site/posts")
	}
	if source.asked != before {
		t.Fatalf("asked the database %d times more", source.asked-before)
	}
	if got := getPosts(t, server, http.MethodPost, "/site/posts"); got.Code != http.StatusMethodNotAllowed {
		t.Fatalf("post: %d", got.Code)
	}
	source.err = errors.New("password=secret")
	if got := getPosts(t, server, http.MethodGet, "/site/posts?page=3"); got.Code != http.StatusServiceUnavailable || got.Body.String() != "posts are not available\n" {
		t.Fatalf("failure: %d %s", got.Code, got.Body)
	}
}

func TestPosts_ServedWhileTheAccountPagesAreOff(t *testing.T) {
	server, err := NewServer("", nil, ageRating, zap.NewNop())
	if err != nil {
		t.Fatal(err)
	}
	server.SetPosts(&fakePosts{})
	if got := getPosts(t, server, http.MethodGet, "/site/posts"); got.Code != http.StatusOK {
		t.Fatalf("posts: %d", got.Code)
	}
	for _, path := range []string{"/account/", "/account/register", "/account/close"} {
		if got := getPosts(t, server, http.MethodGet, path); got.Code != http.StatusNotFound {
			t.Errorf("GET %s: %d", path, got.Code)
		}
		if got := getPosts(t, server, http.MethodPost, path); got.Code != http.StatusNotFound {
			t.Errorf("POST %s: %d", path, got.Code)
		}
	}
}
