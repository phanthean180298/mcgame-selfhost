// The changed figure as one more icon in the row of long buffs. It has no row in player.character_buffs: the shape kept
// with the character is the only truth, and the icon is made from it. Its number is far above those of stored buffs. The
// template is the only one of the original for a changed figure; its text speaks of Halloween, so the own words go along.
package buff

import (
	"time"

	domainbuff "mcgame-server/internal/domain/buff"
	domainchar "mcgame-server/internal/domain/character"
)

const (
	ShapeID       int64 = 2_000_000_000
	shapeTemplate       = 2730
	shapeName           = "Biến hình"
)

func ShapePayload(char *domainchar.Character, now time.Time) map[string]interface{} {
	shape, changed := char.ActiveShape(now)
	if !changed {
		return nil
	}
	payload := map[string]interface{}{
		"id":   ShapeID,
		"bid":  shapeTemplate,
		"type": domainbuff.TypePermanent,
		"name": shapeName,
		"desc": "Do " + shape.Reason + ".",
	}
	if !shape.Until.IsZero() {
		left := int(shape.Until.Sub(now) / time.Second)
		payload["type"] = domainbuff.TypeTimed
		payload["timeAll"] = left
		payload["addTime"] = now.Unix()
		payload["timeLeft"] = left
		payload["ineffectiveTime"] = shape.Until.UnixMilli()
	}
	return payload
}

func WithShape(payload map[string]interface{}, char *domainchar.Character, now time.Time) map[string]interface{} {
	shape := ShapePayload(char, now)
	if shape == nil {
		return payload
	}
	out := make(map[string]interface{}, len(payload)+1)
	for key, value := range payload {
		out[key] = value
	}
	out[encodeBuffKey(ShapeID)] = shape
	return out
}
