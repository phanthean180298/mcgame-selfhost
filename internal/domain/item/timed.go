// Charms and tools that are used as often as wanted until their time is over. The minutes are the "t" of the
// original item table. The end is written on the item when it is made, under the name the client shows it by,
// so sending the item to somebody else does not start the time again. An item made without it counts from the
// day it was made.
package item

import (
	"maps"
	"strconv"
	"time"
)

const timedEndKey = "t"

var timedMinutes = map[int]int{
	1363: 43200, 2946: 21600, 1515: 10080,
	2948: 60, 2949: 21600, 2950: 43200, 3722: 10800, 4941: 720, 4942: 1440,
	1482: 43200, 1483: 43200, 2052: 10080,
	1484: 43200, 1615: 10080,
	1479: 10080, 1480: 43200, 1481: 43200,
	1524: 43200, 1525: 43200,
}

func timedEnd(templateID int, from time.Time) (time.Time, bool) {
	minutes, ok := timedMinutes[templateID]
	return from.Add(time.Duration(minutes) * time.Minute), ok
}

func timedProperties(templateID int, itemType ItemType, now time.Time) map[string]interface{} {
	properties := make(map[string]interface{})
	if end, ok := timedEnd(templateID, now); ok && itemType != ItemTypeEquipment {
		properties[timedEndKey] = strconv.FormatInt(end.UnixMilli(), 10)
	}
	return properties
}

func (i *Item) IsTimed() bool {
	_, ok := timedMinutes[i.TemplateID]
	return ok && i.ItemType != ItemTypeEquipment
}

func (i *Item) TimedEnd() time.Time {
	if text, ok := i.Properties[timedEndKey].(string); ok {
		if ms, err := strconv.ParseInt(text, 10, 64); err == nil && ms > 0 {
			return time.UnixMilli(ms)
		}
	}
	end, _ := timedEnd(i.TemplateID, i.CreatedAt)
	return end
}

func (i *Item) IsTimeOver(now time.Time) bool {
	return i.IsTimed() && !now.Before(i.TimedEnd())
}

func (i *Item) sameEnd(other *Item) bool {
	return !i.IsTimed() || i.TimedEnd().Equal(other.TimedEnd())
}

func (i *Item) SplitOff(slotType SlotType, slotIndex, count int) *Item {
	part := NewItem(i.CharacterID, i.TemplateID, i.ItemType, slotType, slotIndex)
	part.StackCount, part.IsBound, part.ColorCode = count, i.IsBound, i.ColorCode
	maps.Copy(part.Properties, i.Properties)
	if i.IsTimed() {
		part.Properties[timedEndKey] = strconv.FormatInt(i.TimedEnd().UnixMilli(), 10)
	}
	return part
}
