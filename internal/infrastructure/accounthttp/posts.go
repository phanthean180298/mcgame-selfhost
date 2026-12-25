// Read-only posts of the web page: GET /site/posts?kind=news&page=0 and GET /site/posts/{slug}.
// The database hands over published posts only. Answers are kept for half a minute, so a crowd on the
// web page costs the game database a query now and then.
package accounthttp

import (
	"bytes"
	"context"
	"net/http"
	"regexp"
	"strconv"
	"sync"
	"time"

	"go.uber.org/zap"
)

const (
	postsPerPage  = 20
	maxPostsPage  = 100
	postsKept     = 30 * time.Second
	maxPostsKept  = 500
	maxSlugLength = 80
)

var (
	postKinds   = map[string]bool{"": true, "news": true, "event": true, "guide": true, "banner": true, "link": true}
	slugPattern = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)
	noPosts     = []byte("[]")
)

type Posts interface {
	PublishedPosts(ctx context.Context, kind, slug string, limit, offset int) ([]byte, error)
}

type keptPosts struct {
	body  []byte
	until time.Time
}

type postShelf struct {
	source Posts
	mu     sync.Mutex
	kept   map[string]keptPosts
}

func (s *Server) SetPosts(source Posts) {
	s.posts = &postShelf{source: source, kept: make(map[string]keptPosts)}
}

func (p *postShelf) read(ctx context.Context, kind, slug string, page int, now time.Time) ([]byte, error) {
	key := kind + "|" + slug + "|" + strconv.Itoa(page)
	p.mu.Lock()
	found, isKept := p.kept[key]
	p.mu.Unlock()
	if isKept && now.Before(found.until) {
		return found.body, nil
	}
	body, err := p.source.PublishedPosts(ctx, kind, slug, postsPerPage, page*postsPerPage)
	if err != nil {
		return nil, err
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	if len(p.kept) >= maxPostsKept {
		clear(p.kept)
	}
	p.kept[key] = keptPosts{body: body, until: now.Add(postsKept)}
	return body, nil
}

func (s *Server) listPosts(w http.ResponseWriter, r *http.Request) {
	kind := r.URL.Query().Get("kind")
	page := 0
	if text := r.URL.Query().Get("page"); text != "" {
		number, err := strconv.Atoi(text)
		if err != nil || number < 0 || number > maxPostsPage {
			http.Error(w, "invalid page", http.StatusBadRequest)
			return
		}
		page = number
	}
	if !postKinds[kind] {
		http.Error(w, "invalid kind", http.StatusBadRequest)
		return
	}
	s.answerPosts(w, r, kind, "", page)
}

func (s *Server) onePost(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	if len(slug) > maxSlugLength || !slugPattern.MatchString(slug) {
		http.NotFound(w, r)
		return
	}
	s.answerPosts(w, r, "", slug, 0)
}

func (s *Server) answerPosts(w http.ResponseWriter, r *http.Request, kind, slug string, page int) {
	if s.posts == nil {
		http.Error(w, "posts are not available", http.StatusServiceUnavailable)
		return
	}
	body, err := s.posts.read(r.Context(), kind, slug, page, time.Now())
	if err != nil {
		s.logger.Error("Posts of the web page not read", zap.Error(err))
		http.Error(w, "posts are not available", http.StatusServiceUnavailable)
		return
	}
	if slug != "" {
		if bytes.Equal(body, noPosts) {
			http.NotFound(w, r)
			return
		}
		body = body[1 : len(body)-1]
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=30")
	_, _ = w.Write(body)
}
