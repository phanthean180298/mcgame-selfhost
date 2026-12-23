#!/bin/sh
# Builds the working copy as its own image and restarts the load test server with it.
set -eu
cd "$(dirname "$0")/../.."
docker build -q -t mcgame-load-server . 
LOADTEST_IMAGE=mcgame-load-server docker compose -f docker/loadtest/docker-compose.yml up -d --force-recreate server
