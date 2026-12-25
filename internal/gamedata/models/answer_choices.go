// A quiz question can be asked only when the choice that is right has a text. Twelve rows of the
// original data lost it.
package models

func (t *AnswerTemplate) Answerable() bool {
	right := map[string]string{"A": t.A, "B": t.B, "C": t.C, "D": t.D}[t.R]
	return right != ""
}
