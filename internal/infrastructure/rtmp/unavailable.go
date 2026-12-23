// Tells the player that a feature is not open when the client calls something the server does not offer.
// Calls the client makes on its own to load a panel stay silent, otherwise the message would appear at login.
package rtmp

import "strings"

const featureClosedMessage = "Tính năng này chưa mở."

var backgroundPrefixes = []string{"get", "init", "check", "update", "refresh", "flush", "sync"}

var playerRequestWords = []string{"Award", "Gift", "Reward", "Envelope"}

func isBackgroundCall(method string) bool {
	for _, word := range playerRequestWords {
		if strings.Contains(method, word) {
			return false
		}
	}
	for _, prefix := range backgroundPrefixes {
		if strings.HasPrefix(method, prefix) {
			return true
		}
	}
	return false
}

func notifyFeatureClosed(conn *Connection, method string) {
	if conn.GetCharacterID() == 0 || isBackgroundCall(method) {
		return
	}
	_ = conn.SendCallback("onRedMsg", featureClosedMessage)
}
