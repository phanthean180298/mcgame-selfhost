// System mail to one player, a list or everyone. A campaign is stored first and then delivered in
// batches by Run. Each batch and its position are one transaction and a player can hold only one
// mail of a campaign, so a restart or a repeated request never sends twice.
package mail

import (
	"context"
	"slices"
	"strings"
	"time"

	"go.uber.org/zap"
)

const (
	campaignBatch       = 500
	campaignRetry       = time.Minute
	MaxCampaignMoney    = 1_000_000_000
	MaxCampaignGold     = 1_000_000
	MaxCampaignItems    = 9_999
	MaxListedRecipients = 1_000
	maxReferenceLength  = 100
)

func (s *Service) SendCampaign(ctx context.Context, campaign Campaign, toEveryone bool) (int64, bool, error) {
	subject, text, err := cleanText(campaign.Subject, campaign.Text, false)
	if err != nil || subject == "" {
		return 0, false, ErrInvalidText
	}
	campaign.Subject, campaign.Text = subject, text
	campaign.Reference = strings.TrimSpace(campaign.Reference)
	if campaign.Reference == "" || len(campaign.Reference) > maxReferenceLength {
		return 0, false, ErrInvalidGift
	}
	if campaign.Money < 0 || campaign.Money > MaxCampaignMoney || campaign.Gold < 0 || campaign.Gold > MaxCampaignGold {
		return 0, false, ErrInvalidGift
	}
	if campaign.TemplateID != 0 {
		if campaign.StackCount < 1 || campaign.StackCount > MaxCampaignItems {
			return 0, false, ErrInvalidGift
		}
		if _, err := s.items.BuildGrantItems(campaign.TemplateID, campaign.ItemType, campaign.StackCount, campaign.IsBound); err != nil {
			return 0, false, err
		}
	}
	if toEveryone {
		campaign.RecipientIDs = nil
	} else {
		ids := slices.Compact(slices.Sorted(slices.Values(campaign.RecipientIDs)))
		if len(ids) == 0 || len(ids) > MaxListedRecipients || ids[0] <= 0 {
			return 0, false, ErrNoRecipients
		}
		campaign.RecipientIDs = ids
	}

	id, created, err := s.store.CreateCampaign(ctx, campaign)
	if err != nil {
		return 0, false, err
	}
	select {
	case s.wake <- struct{}{}:
	default:
	}
	return id, created, nil
}

func (s *Service) Run(ctx context.Context) {
	ticker := time.NewTicker(campaignRetry)
	defer ticker.Stop()
	for {
		if err := s.deliverPending(ctx); err != nil && ctx.Err() == nil {
			s.logger.Error("System mail not fully delivered, will retry", zap.Error(err))
		}
		if err := s.returnExpired(ctx); err != nil && ctx.Err() == nil {
			s.logger.Error("Mails that ran out were not all given back, will retry", zap.Error(err))
		}
		select {
		case <-ctx.Done():
			return
		case <-s.wake:
		case <-ticker.C:
		}
	}
}

func (s *Service) deliverPending(ctx context.Context) error {
	ids, err := s.store.UnfinishedCampaigns(ctx)
	if err != nil {
		return err
	}
	for _, id := range ids {
		for finished := false; !finished; {
			var delivered []Delivery
			delivered, finished, err = s.store.DeliverCampaign(ctx, id, campaignBatch)
			if err != nil {
				return err
			}
			for _, delivery := range delivered {
				s.Announce(ctx, delivery)
			}
		}
	}
	return nil
}
