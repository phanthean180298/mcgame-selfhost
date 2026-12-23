// Sends one line of text to a chat webhook. Slack and Telegram read "text", Discord reads
// "content"; the URL is a secret and is never logged.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"
)

type notifier struct {
	url    string
	chatID string
	client *http.Client
}

func newNotifier(url, chatID string) *notifier {
	return &notifier{url: strings.TrimSpace(url), chatID: chatID, client: &http.Client{Timeout: 10 * time.Second}}
}

func (n *notifier) send(ctx context.Context, text string) error {
	if n.url == "" {
		return nil
	}
	field := "text"
	if strings.Contains(n.url, "discord") {
		field = "content"
	}
	payload := map[string]string{field: text}
	if n.chatID != "" {
		payload["chat_id"] = n.chatID
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, n.url, bytes.NewReader(body))
	if err != nil {
		return errors.New("the webhook address is not valid")
	}
	request.Header.Set("Content-Type", "application/json")
	response, err := n.client.Do(request)
	if err != nil {
		return errors.New("the webhook did not answer")
	}
	defer response.Body.Close()
	if response.StatusCode >= http.StatusMultipleChoices {
		return fmt.Errorf("the webhook answered %d", response.StatusCode)
	}
	return nil
}
