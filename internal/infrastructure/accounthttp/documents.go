// The legal documents on the account pages. The texts in documents/ are drafts for the lawyer and
// carry a notice that says so. Only headings, list items and paragraphs are used in them.
package accounthttp

import (
	"bytes"
	"embed"
	"html/template"
	"net/http"
	"strings"

	"go.uber.org/zap"
)

//go:embed documents/*.md
var documentFiles embed.FS

var documentNames = []string{"terms", "privacy", "rules", "complaints"}

type document struct {
	Title    string
	Sections []section
}

type section struct {
	Heading string
	Blocks  []block
}

type block struct {
	Items []string
	Text  string
}

func parseDocument(source string) document {
	var d document
	for line := range strings.Lines(source) {
		line = strings.TrimSpace(line)
		switch {
		case line == "":
			continue
		case strings.HasPrefix(line, "# "):
			d.Title = line[2:]
			continue
		case strings.HasPrefix(line, "## "):
			d.Sections = append(d.Sections, section{Heading: line[3:]})
			continue
		}
		if len(d.Sections) == 0 {
			d.Sections = append(d.Sections, section{})
		}
		s := &d.Sections[len(d.Sections)-1]
		item, isItem := strings.CutPrefix(line, "- ")
		if !isItem {
			s.Blocks = append(s.Blocks, block{Text: line})
			continue
		}
		if len(s.Blocks) == 0 || s.Blocks[len(s.Blocks)-1].Items == nil {
			s.Blocks = append(s.Blocks, block{})
		}
		last := &s.Blocks[len(s.Blocks)-1]
		last.Items = append(last.Items, item)
	}
	return d
}

func (s *Server) documentPages(mux *http.ServeMux) error {
	page, err := template.ParseFS(files, "document.html", "nav.html")
	if err != nil {
		return err
	}
	for _, name := range documentNames {
		source, err := documentFiles.ReadFile("documents/" + name + ".md")
		if err != nil {
			return err
		}
		d := parseDocument(string(source))
		mux.HandleFunc("GET /account/"+name, func(w http.ResponseWriter, _ *http.Request) {
			var out bytes.Buffer
			if err := page.Execute(&out, struct {
				document
				AgeRating string
			}{d, s.ageRating()}); err != nil {
				s.logger.Error("Document page failed", zap.Error(err))
				http.Error(w, "Lỗi hệ thống", http.StatusInternalServerError)
				return
			}
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			_, _ = out.WriteTo(w)
		})
	}
	return nil
}
