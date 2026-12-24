// Tells the client about star palace prizes that do not show up as bag items: medals, and items that went to the mail.
package utils

import appstarinstance "mcgame-server/internal/application/starinstance"

const (
	palaceMailedText = "Túi đồ đã đầy, phần thưởng Tinh Cung đã được gửi vào hộp thư"
	palaceLostText   = "Không nhận được một phần thưởng Tinh Cung vì túi đã đầy"
)

type callbackSender interface {
	SendCallback(method string, args ...interface{}) error
}

func SendPalacePrizeNotes(sender callbackSender, prizes []appstarinstance.GivenPrize) {
	for _, prize := range prizes {
		if prize.MedalSlot > 0 {
			_ = sender.SendCallback("updateMedalInBag", map[string]interface{}{"i": prize.MedalSlot, "t": prize.ID, "n": prize.MedalHave})
		}
		if prize.Mailed {
			_ = sender.SendCallback("onSystemSay", palaceMailedText)
		}
		if prize.Lost {
			_ = sender.SendCallback("onSystemSay", palaceLostText)
		}
	}
}
