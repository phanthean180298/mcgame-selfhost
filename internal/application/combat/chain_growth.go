// Open-sourced by BaoLT

// A skill whose damage grows with every blow of its chain says so in its text: "Lần đầu gây 0.8 sát thương thường, sau đó
// mỗi lượt sẽ tích lũy thêm 0.4 sát thương" (Hồng Liên Xung Trảm, 6087 to 6096). How the blows follow: chain_blows.go.
package combat

import "regexp"

var growsPerBlow = regexp.MustCompile(`mỗi lượt sẽ tích lũy thêm (\d+(?:\.\d+)?) sát thương`)

func chainGrowthOf(text string) float64 {
	found := growsPerBlow.FindStringSubmatch(tidyText(text))
	if found == nil {
		return 0
	}
	return number(found[1])
}
