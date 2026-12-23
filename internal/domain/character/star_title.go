// Star Palace title: the player picks its three words, so the text is kept with the character, in the process data
// next to the dye color. The title itself is an ordinary owned title that runs out after a month.
package character

import "strings"

const (
	starTitleKey   = "starTitle"
	StarTitleID    = 211
	StarTitleCost  = 450
	starTitleSpace = " "
)

var (
	starTitleFirst = [...]string{"Ngang Ngược", "Thần bí", "Tinh Nghịch", "Khờ Khạo", "Phong Lưu", "Mơ Mộng", "Hào Phóng", "Nhí Nhảnh", "Lãng Mạn", "Gian Ác", "Ngốc Nghếch", "Đa Tình"}
	starTitleMid   = [...]string{"quá", "rất", "cực"}
	starTitleLast  = [...]string{"Cung Bạch Dương", "Cung Kim Ngưu", "Cung Song Tử", "Cung Cự Giải", "Cung Sư Tử", "Cung Xử Nữ", "Cung Thiên Bình", "Cung Hổ Cáp", "Cung Nhân Mã", "Cung Ma Kết", "Cung Bảo Bình", "Cung Song Ngư"}
)

func StarTitleText(first, mid, last int64) (string, bool) {
	if first < 1 || first > int64(len(starTitleFirst)) || mid < 1 || mid > int64(len(starTitleMid)) || last < 1 || last > int64(len(starTitleLast)) {
		return "", false
	}
	return strings.Join([]string{starTitleLast[last-1], starTitleMid[mid-1], starTitleFirst[first-1]}, starTitleSpace), true
}

func (c *Character) StarTitle() string {
	text, _ := c.PMProcessData[starTitleKey].(string)
	return text
}

func (c *Character) SetStarTitle(text string) {
	data := make(map[string]interface{}, len(c.PMProcessData)+1)
	for key, value := range c.PMProcessData {
		data[key] = value
	}
	data[starTitleKey] = text
	c.PMProcessData = data
}

func (c *Character) ActiveTitleText(titleID int) string {
	if titleID != StarTitleID {
		return ""
	}
	return c.StarTitle()
}
