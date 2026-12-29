// Raising features by themselves within a sum of gold: which services know the price of the next try.
package main

import (
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/handlers/autorise"

	"go.uber.org/zap"
)

func registerAutoRise(dispatcher *rtmp.RPCDispatcher, sources autorise.Sources, log *zap.Logger) {
	autorise.NewHandler(sources, log).RegisterHandlers(dispatcher)
}
