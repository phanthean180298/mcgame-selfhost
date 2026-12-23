// SMS providers. "fake" writes the message to the server log for local trials and is refused in
// production by the config check. A real provider needs a contract and a registered brand name.
package sms

import (
	"context"
	"fmt"

	"go.uber.org/zap"
)

const ProviderFake = "fake"

type Sender interface {
	Send(ctx context.Context, phone, text string) error
}

func New(provider string, logger *zap.Logger) (Sender, error) {
	if provider != ProviderFake {
		return nil, fmt.Errorf("unknown sms provider %q", provider)
	}
	return &fakeSender{logger: logger}, nil
}

type fakeSender struct {
	logger *zap.Logger
}

func (s *fakeSender) Send(_ context.Context, phone, text string) error {
	s.logger.Info("Fake SMS", zap.String("phone", phone), zap.String("sms", text))
	return nil
}
