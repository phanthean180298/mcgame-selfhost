// Open-sourced by BaoLT

package magicweapon

var artifactQualityArr = []float64{0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0}

const (
	StageEightMin    = 0.9
	StageEightMax    = 2.0
	StageEightItemID = 4758
)

func ComputeStageVong(instMainPropNum1, templateMainPropNum1 float64) int {
	if templateMainPropNum1 <= 0 {
		return 0
	}
	ratio := instMainPropNum1 / templateMainPropNum1
	stage := 0
	for i, threshold := range artifactQualityArr {
		if ratio >= threshold {
			stage = i + 1
		}
	}
	return stage
}

type ActivateMWProRange struct {
	PropType int
	ValMax   float64
	ValMin   float64
	Top0     float64
	Top1     float64
	Top2     float64
	Top3     float64
}

var activateMWPro = map[int]ActivateMWProRange{
	1:  {PropType: 1, ValMax: 12000, ValMin: 1200, Top0: 2680, Top1: 4926, Top2: 11999, Top3: 12000},
	2:  {PropType: 2, ValMax: 500, ValMin: 50, Top0: 112, Top1: 205, Top2: 499, Top3: 500},
	4:  {PropType: 4, ValMax: 3000, ValMin: 300, Top0: 670, Top1: 1232, Top2: 2999, Top3: 3000},
	5:  {PropType: 5, ValMax: 2400, ValMin: 240, Top0: 536, Top1: 985, Top2: 2399, Top3: 2400},
	6:  {PropType: 6, ValMax: 10000, ValMin: 1000, Top0: 2233, Top1: 4105, Top2: 9999, Top3: 10000},
	7:  {PropType: 7, ValMax: 10000, ValMin: 1000, Top0: 2233, Top1: 4105, Top2: 9999, Top3: 10000},
	8:  {PropType: 8, ValMax: 5, ValMin: 0.5, Top0: 1.1, Top1: 2.1, Top2: 4.9, Top3: 5},
	9:  {PropType: 9, ValMax: 5, ValMin: 0.5, Top0: 1.1, Top1: 2.1, Top2: 4.9, Top3: 5},
	11: {PropType: 11, ValMax: 1200, ValMin: 120, Top0: 268, Top1: 493, Top2: 1199, Top3: 1200},
	13: {PropType: 13, ValMax: 4, ValMin: 0.4, Top0: 0.9, Top1: 1.6, Top2: 3.9, Top3: 4},
	27: {PropType: 27, ValMax: 4, ValMin: 0.4, Top0: 0.9, Top1: 1.6, Top2: 3.9, Top3: 4},
}

func ActivatePropRange(propType int) (ActivateMWProRange, bool) {
	r, ok := activateMWPro[propType]
	return r, ok
}

func ActivatePropTypes() []int {
	out := make([]int, 0, len(activateMWPro))
	for t := range activateMWPro {
		out = append(out, t)
	}
	return out
}
