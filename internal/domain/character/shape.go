// Going back to the own figure before a shape is over, and the words that tell why the figure is changed and until when.
// The shape itself is stored by SetPMTransform. EndShape takes away a shape whose time is over and says whether there was
// one, so that its end is told once.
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

type Shape struct {
	Reason string
	Until  time.Time
}

func (c *Character) ActiveShape(now time.Time) (Shape, bool) {
	if _, changed := c.ActivePMTransformResCode(now); !changed {
		return Shape{}, false
	}
	entry, _ := c.PMProcessData[shapeKey].(map[string]interface{})
	shape := Shape{Reason: shapeReasonUnknown}
	if reason, _ := entry["reason"].(string); reason != "" {
		shape.Reason = reason
	}
	if at := toInt64(entry["expiresAt"]); at > 0 {
		shape.Until = time.Unix(at, 0).In(now.Location())
	}
	return shape, true
}

func (c *Character) ShapeNote(now time.Time) string {
	shape, changed := c.ActiveShape(now)
	if !changed {
		return ""
	}
	until := ""
	if !shape.Until.IsZero() {
		until = fmt.Sprintf(" Hình cũ trở lại lúc %s.", shape.Until.Format(shapeTimeLayout))
	}
	return fmt.Sprintf("Bạn đang biến hình do %s.%s Muốn trở lại sớm hơn, hãy bấm vào biểu tượng biến hình trong dãy hiệu ứng.", shape.Reason, until)
}

func (c *Character) EndShape(now time.Time) bool {
	if c == nil {
		return false
	}
	if _, stored := c.PMProcessData[shapeKey]; !stored {
		return false
	}
	if _, changed := c.ActivePMTransformResCode(now); changed {
		return false
	}
	c.ClearShape()
	return true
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
