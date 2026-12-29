// The feather stages of all rounds counted as one row.
package pet

func (f FeatherStage) Steps() (done, most int) {
	return f.Round*featherLastStage + f.Stage, featherRounds * featherLastStage
}
