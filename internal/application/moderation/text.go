// Cleans text written by a player before others see it. The client renders chat as HTML, so only
// bold, italic, underline and a font color survive; links and images are removed. Banned words are
// replaced when they stand alone, so "class" is safe even if a banned word is part of it.
package moderation

import (
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

const mask = "***"

var (
	markup    = regexp.MustCompile(`<[^<>]*>`)
	plainTag  = regexp.MustCompile(`(?i)^</?(?:b|i|u)>$`)
	fontClose = regexp.MustCompile(`(?i)^</font>$`)
	fontOpen  = regexp.MustCompile(`(?i)^<font\b`)
	fontColor = regexp.MustCompile(`(?i)\bcolor=["'](#[0-9a-f]{6})["']`)
)

func PlainText(raw string) string {
	return strings.TrimSpace(markup.ReplaceAllString(raw, ""))
}

func VisibleLength(raw string) int {
	return utf8.RuneCountInString(PlainText(raw))
}

func CleanMarkup(raw string, words []string) string {
	var out strings.Builder
	last := 0
	for _, at := range markup.FindAllStringIndex(raw, -1) {
		out.WriteString(cleanSegment(raw[last:at[0]], words))
		out.WriteString(safeTag(raw[at[0]:at[1]]))
		last = at[1]
	}
	out.WriteString(cleanSegment(raw[last:], words))
	return out.String()
}

func cleanSegment(text string, words []string) string {
	return strings.NewReplacer("<", "&lt;", ">", "&gt;").Replace(MaskWords(text, words))
}

func safeTag(tag string) string {
	switch {
	case plainTag.MatchString(tag), fontClose.MatchString(tag):
		return tag
	case fontOpen.MatchString(tag):
		if color := fontColor.FindStringSubmatch(tag); color != nil {
			return `<FONT COLOR="` + color[1] + `">`
		}
		return "<FONT>"
	default:
		return ""
	}
}

func MaskWords(text string, words []string) string {
	source := []rune(text)
	lower := lowerRunes(source)
	var out []rune
	for i := 0; i < len(source); {
		length := bannedAt(lower, i, words)
		if length == 0 {
			out = append(out, source[i])
			i++
			continue
		}
		out = append(out, []rune(mask)...)
		i += length
	}
	return string(out)
}

func HasBannedWord(text string, words []string) bool {
	return MaskWords(text, words) != text
}

func bannedAt(text []rune, start int, words []string) int {
	if start > 0 && isWordRune(text[start-1]) {
		return 0
	}
	longest := 0
	for _, word := range words {
		runes := lowerRunes([]rune(word))
		end := start + len(runes)
		if len(runes) <= longest || end > len(text) || string(text[start:end]) != string(runes) {
			continue
		}
		if end < len(text) && isWordRune(text[end]) {
			continue
		}
		longest = len(runes)
	}
	return longest
}

func lowerRunes(source []rune) []rune {
	lower := make([]rune, len(source))
	for i, r := range source {
		lower[i] = unicode.ToLower(r)
	}
	return lower
}

func isWordRune(r rune) bool {
	return unicode.IsLetter(r) || unicode.IsDigit(r) || unicode.IsMark(r)
}
