package item

import "testing"

func TestIsUnfinished(t *testing.T) {
	cases := map[string]struct {
		templateID   int
		templateType int
		want         bool
	}{
		"wing name feather has no feature":      {templateID: 2905, templateType: 518, want: true},
		"wing star feather works in its panel":  {templateID: 2906, templateType: 518, want: false},
		"temporary bag has no feature":          {templateID: 2834, templateType: 517, want: true},
		"bait has no feature":                   {templateID: 2982, templateType: 515, want: true},
		"flour is handed in for a quest":        {templateID: 2391, templateType: 515, want: false},
		"magic weapon stone works in its panel": {templateID: 2330, templateType: 510, want: false},
		"fairy skill book works in its panel":   {templateID: 3577, templateType: 521, want: false},
		"ordinary potion":                       {templateID: 158, templateType: 501, want: false},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			if got := IsUnfinished(tc.templateID, tc.templateType); got != tc.want {
				t.Fatalf("IsUnfinished = %v, want %v", got, tc.want)
			}
		})
	}
}
