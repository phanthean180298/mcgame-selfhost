package moderation

import "testing"

func TestCleanMarkup(t *testing.T) {
	words := []string{"khốn nạn", "xấu"}
	for raw, want := range map[string]string{
		"xin chào":                                  "xin chào",
		"đồ KHỐN NẠN, đi đi":                        "đồ ***, đi đi",
		"xấuxa và xấu":                              "xấuxa và ***",
		`<img src="http://x/a">`:                    "",
		`<a href="http://x">bấm</a>`:                "bấm",
		`<a href='event:L_PID|1|An'>[An]</a>`:       "[An]",
		`<FONT COLOR="#FF0000" SIZE="90">to</FONT>`: `<FONT COLOR="#FF0000">to</FONT>`,
		`<font color="red" onclick="x">a</font>`:    "<FONT>a</font>",
		"[@IT|719|Loa] 1 < 2":                       "[@IT|719|Loa] 1 &lt; 2",
		"<b>xấu</b>":                                "<b>***</b>",
		`<<img src=x>img src=y>`:                    "&lt;img src=y&gt;",
	} {
		if got := CleanMarkup(raw, words); got != want {
			t.Errorf("%s\n got  %s\n want %s", raw, got, want)
		}
	}
}

func TestPlainTextAndNames(t *testing.T) {
	if got := PlainText(`<FONT COLOR="#FF0000">/gm mất đồ</FONT>`); got != "/gm mất đồ" {
		t.Fatal(got)
	}
	if !HasBannedWord("Xấu", []string{"xấu"}) || HasBannedWord("An", []string{"xấu"}) {
		t.Fatal("name check")
	}
}
