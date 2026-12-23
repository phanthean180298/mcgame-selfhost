// Mail as the Flash client reads it (MailManagerPanel, MailPanel, MailNoticePanel).
// The client puts the text into htmlText, so markup is escaped and a mail cannot carry links or images.
package mail

import (
	"math"
	"strconv"
	"strings"

	appmail "mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/item"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
)

const (
	noItem             = -1
	notRead            = -1
	noCashOnDelivery   = -1
	tableItemTemplate  = 29
	tableEquipTemplate = 19
	maxExactInteger    = 1 << 53
)

var escapeMarkup = strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;")

func toClient(m *appmail.Mail) map[string]interface{} {
	money, gold := m.Money, m.Gold
	itemType, itemID, stack := noItem, noItem, noItem
	if m.Claimed {
		money, gold = 0, 0
	} else if m.TemplateID > 0 {
		itemType, itemID, stack = tableItemTemplate, m.TemplateID, m.StackCount
		if m.ItemType == item.ItemTypeEquipment {
			itemType = tableEquipTemplate
		}
	}
	readDate := float64(notRead)
	if m.ReadAt != nil {
		readDate = float64(m.ReadAt.UnixMilli())
	}
	return map[string]interface{}{
		"id":         float64(m.ID),
		"senderId":   float64(m.SenderID),
		"sn":         m.SenderName,
		"receiverId": float64(m.RecipientID),
		"subject":    m.Subject,
		"text":       escapeMarkup.Replace(m.Text),
		"money":      float64(money),
		"gold":       float64(gold),
		"codMoney":   float64(0),
		"codGold":    float64(0),
		"codFlag":    float64(noCashOnDelivery),
		"itemType":   float64(itemType),
		"itemId":     float64(itemID),
		"stackNum":   float64(stack),
		"date":       float64(m.CreatedAt.UnixMilli()),
		"readDate":   readDate,
	}
}

func toClientList(mails []*appmail.Mail) map[string]interface{} {
	list := make(map[string]interface{}, len(mails))
	for _, m := range mails {
		list[strconv.FormatInt(m.ID, 10)] = toClient(m)
	}
	return list
}

func parseMailID(value interface{}) (int64, bool) {
	number, ok := value.(float64)
	if !ok || number < 1 || number > maxExactInteger || number != math.Trunc(number) {
		return 0, false
	}
	return int64(number), true
}

func carriesAssets(payload map[string]interface{}) bool {
	for _, key := range []string{"money", "gold", "codMoney", "codGold", "codFlag", "id", "type"} {
		value, present := payload[key]
		if !present || value == nil {
			continue
		}
		if number, ok := value.(float64); !ok || !(number <= 0) {
			return true
		}
	}
	return false
}

func parseMailIDs(value interface{}) []int64 {
	var values []interface{}
	switch list := value.(type) {
	case []interface{}:
		values = list
	default:
		for key, entry := range rtmputils.NormalizeAMFMap(value) {
			if key != "length" {
				values = append(values, entry)
			}
		}
	}
	ids := make([]int64, 0, len(values))
	for _, entry := range values {
		if id, ok := parseMailID(entry); ok {
			ids = append(ids, id)
		}
	}
	return ids
}
