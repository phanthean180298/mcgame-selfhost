// Wires what the dashboard says to everybody: announcements in the game and posts of the web page.
package main

import (
	"context"

	"go.uber.org/zap"

	"mcgame-server/internal/application/announce"
	"mcgame-server/internal/infrastructure/persistence/postgres"
	"mcgame-server/internal/infrastructure/rtmp"
	authhandler "mcgame-server/internal/presentation/rtmp/handlers/auth"
)

func startAnnouncements(ctx context.Context, news *postgres.NewsRepository, players *rtmp.Server, logins *authhandler.Handler, log *zap.Logger) {
	service := announce.NewService(news, players, log)
	logins.SetLoginTexts(service.LoginTexts)
	go service.Run(ctx)
}
