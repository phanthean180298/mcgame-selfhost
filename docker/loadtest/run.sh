#!/bin/sh
# Runs the bot inside the load test network, for example: run.sh -mode play -bots 100,500 -for 3m
set -eu
cd "$(dirname "$0")/../.."
GOOS=linux CGO_ENABLED=0 go build -o bin/loadbot-linux ./cmd/loadbot
exec docker run --rm --name mcgame-load-bot --network mcgame-load_default -v "$PWD/bin:/bots:ro" --entrypoint /bots/loadbot-linux \
  node:22-alpine -play server:8082 -rtmp server:1935 -metrics server:2112 -methods /bots/methods.txt "$@"
