// Open-sourced by BaoLT

// A skill whose damage grows with every blow of its chain says so in its text: "Lần đầu gây 0.8 sát thương thường, sau đó
// mỗi lượt sẽ tích lũy thêm 0.4 sát thương" (Hồng Liên Xung Trảm, 6087 to 6096). How the blows follow: chain_blows.go.
//
// Magic of pets that chains blow after blow, with its forms and its gem forms, asked for by the owner on 30 December 2026:
// Nhịp Đập Trái Tim (up to 11 blows: http://news.yeyou.com/content/2011-03-16/20110316150052516.shtml), Quyến Luyến Không
// Rời ("Liên tục tấn công ma pháp, mỗi lần tạo 60%...") and Sáng Thế Chi Phá of the horse (the owner's memory).
// The official page of the rabbit says that a chained Nhịp Đập is stronger, without a number, so no growth is added
// (http://mc.lezi.com/active/201103_fallen_city/pet.html).
package combat

import "regexp"

var growsPerBlow = regexp.MustCompile(`mỗi lượt sẽ tích lũy thêm (\d+(?:\.\d+)?) sát thương`)

var longChains = map[string]bool{
	"SKILL536601": true, "SKILL1000711": true,
	"SKILL483601": true,
	"SKILL701790": true, "SKILL701791": true, "SKILL701792": true,
	"SKILL1000720": true, "SKILL1000721": true, "SKILL1000722": true,
}

func chainGrowthOf(text string) float64 {
	found := growsPerBlow.FindStringSubmatch(tidyText(text))
	if found == nil {
		return 0
	}
	return number(found[1])
}
