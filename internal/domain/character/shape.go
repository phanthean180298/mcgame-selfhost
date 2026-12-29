// Going back to the own figure before a shape is over, and the words that tell why the figure is changed and until when.
// The shape itself is stored by SetPMTransform.
package character

import (
	"fmt"
	"time"
)

const (
	ShapeOverNote = "Hết giờ biến hình, bạn đã trở lại hình dáng ban đầu."

	shapeKey           = "pm13Transform"
	shapeReasonUnknown = "đặc quyền VIP hoặc thẻ biến hình"
	shapeTimeLayout    = "15:04 ngày 02/01"
)

func (c *Character) ShapeNote(now time.Time) string {
	if _, changed := c.ActivePMTransformResCode(now); !changed {
		return ""
	}
	entry, _ := c.PMProcessData[shapeKey].(map[string]interface{})
	reason, _ := entry["reason"].(string)
	if reason == "" {
		reason = shapeReasonUnknown
	}
	until := ""
	if at := toInt64(entry["expiresAt"]); at > 0 {
		until = fmt.Sprintf(" Hình cũ trở lại lúc %s.", time.Unix(at, 0).In(now.Location()).Format(shapeTimeLayout))
	}
	return fmt.Sprintf("Bạn đang biến hình do %s.%s Muốn trở lại sớm hơn, hãy dùng Thẻ Hoàn Nguyên.", reason, until)
}

func (c *Character) ClearShape() {
	if c == nil {
		return
	}
	left := make(map[string]interface{}, len(c.PMProcessData))
	for key, value := range c.PMProcessData {
		if key != shapeKey {
			left[key] = value
		}
	}
	c.PMProcessData = left
}
