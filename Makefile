# MCGame Server Makefile

.PHONY: client client-build loadtest-up loadtest-down all protocol build check test test-verbose test-coverage test-race clean run help game

# Go parameters
GOCMD=go
GOBUILD=$(GOCMD) build
GOTEST=$(GOCMD) test
GOVET=$(GOCMD) vet
GOMOD=$(GOCMD) mod
BINARY_NAME=gameserver
BINARY_PATH=bin/$(BINARY_NAME)
MAIN_PATH=./cmd/gameserver
DOCKER_ENV_FILE=docker/.env

### Host runs (make run) reach the compose stack through docker/.env.
env_value=$(shell grep -m1 '^$(1)=' $(DOCKER_ENV_FILE) 2>/dev/null | cut -d= -f2-)
HOST_RUN_ENV=MCGAME_DATABASE_PORT=$(call env_value,POSTGRES_DIRECT_PORT) MCGAME_DATABASE_USER=game_server MCGAME_DATABASE_PASSWORD='$(call env_value,GAME_DB_PASSWORD)' \
	MCGAME_AUTH_DATABASE_PORT=$(call env_value,POSTGRES_DIRECT_PORT) MCGAME_AUTH_DATABASE_USER=game_server MCGAME_AUTH_DATABASE_PASSWORD='$(call env_value,GAME_DB_PASSWORD)' \
	MCGAME_ACCOUNT_HTTP_IDENTITY_KEY='$(call env_value,GAME_IDENTITY_KEY)' \
	MCGAME_ADMIN_HTTP_SECRET='$(call env_value,ADMIN_DASHBOARD_SECRET)' \
	MCGAME_REDIS_PORT=$(call env_value,REDIS_LOCAL_PORT) MCGAME_REDIS_PASSWORD='$(call env_value,REDIS_PASSWORD)'

# Test parameters
COVERAGE_FILE=coverage.out
COVERAGE_HTML=coverage.html

# Default target
all: build

## Build targets
protocol: ## Write the TypeScript types of the browser protocol (docs/protocol/play.ts)
	$(GOBUILD) -o bin/protogen ./cmd/protogen
	bin/protogen docs/protocol/play.ts

build: ## Build the application
	@echo "Building..."
	$(GOBUILD) -o $(BINARY_PATH) $(MAIN_PATH)
	@echo "Build complete: $(BINARY_PATH)"

## Test targets
test: ## Run all tests
	$(GOTEST) ./...

test-verbose: ## Run all tests with verbose output
	$(GOTEST) -v ./...

test-coverage: ## Run tests with coverage report
	$(GOTEST) -coverprofile=$(COVERAGE_FILE) ./...
	$(GOCMD) tool cover -html=$(COVERAGE_FILE) -o $(COVERAGE_HTML)
	@echo "Coverage report: $(COVERAGE_HTML)"
	$(GOCMD) tool cover -func=$(COVERAGE_FILE) | grep total

test-race: ## Run tests with race detector
	$(GOTEST) -race ./...

test-short: ## Run only short tests
	$(GOTEST) -short ./...

test-bench: ## Run benchmarks
	$(GOTEST) -bench=. -benchmem ./...

test-rtmp: ## Run RTMP package tests
	$(GOTEST) -v ./pkg/rtmp/...

test-infra: ## Run infrastructure tests
	$(GOTEST) -v ./internal/infrastructure/...

test-cache: ## Run cache tests
	$(GOTEST) -v ./internal/infrastructure/cache/...

test-center: ## Run center service tests
	$(GOTEST) -v ./internal/application/center/...

test-errors: ## Run error package tests
	$(GOTEST) -v ./pkg/errors/...

check: ## Build, vet and test, printing failures only
	@mkdir -p bin
	@$(GOBUILD) -o $(BINARY_PATH) $(MAIN_PATH)
	@$(GOVET) ./...
	@if $(GOTEST) ./... > bin/check.log 2>&1; then echo "check: all tests passed"; \
	else grep -E '^(FAIL|panic:)|^ *--- FAIL|_test\.go:[0-9]+:' bin/check.log | head -60; echo "full log: bin/check.log"; exit 1; fi

## Lint and vet
vet: ## Run go vet
	$(GOVET) ./...

lint: vet ## Run linters (alias for vet)

## Dependencies
deps: ## Download dependencies
	$(GOMOD) download

tidy: ## Tidy go.mod
	$(GOMOD) tidy

## Run targets
run: build ## Build and run the application on the host against the compose database
	$(HOST_RUN_ENV) ./$(BINARY_PATH)

run-dev: ## Run in development mode with hot reload (requires air)
	air

CLIENT_URL=http://127.0.0.1:5191
CLIENT_FILES=$(HOME)/Library/Caches/mcgame-client-web
client: ## The game in the browser (client-web), against the running stack: make client
	@[ -d client-web/node_modules ] || (cd client-web && pnpm install)
	@[ -d "$(CLIENT_FILES)/public/art" ] || (git fetch origin +refs/heads/art:refs/remotes/origin/art && git worktree add -B art "$(CLIENT_FILES)/public" origin/art)
	@[ -f "$(CLIENT_FILES)/dist/index.html" ] || $(MAKE) -s client-build
	@curl -s -o /dev/null $(CLIENT_URL) || (cd client-web && nohup ./node_modules/.bin/vite preview >"$(CLIENT_FILES)/preview.log" 2>&1 &)
	@echo "Open $(CLIENT_URL) (after a commit: make client-build)"

# Every commit is unpacked once into a folder of its own outside the project.
CLIENT_COMMIT=$(shell git rev-parse --short HEAD)
CLIENT_SOURCE=$(CLIENT_FILES)/source/$(CLIENT_COMMIT)
client-build: ## Build client-web from the last commit, so unfinished files in the folder stay out
	@[ -d "$(CLIENT_SOURCE)" ] || (mkdir -p "$(CLIENT_SOURCE)" && git archive $(CLIENT_COMMIT) client-web | tar -x -C "$(CLIENT_SOURCE)" && \
		ln -s "$(CURDIR)/client-demo" "$(CLIENT_SOURCE)/client-demo" && ln -s "$(CURDIR)/client-web/node_modules" "$(CLIENT_SOURCE)/client-web/node_modules")
	@cd "$(CLIENT_SOURCE)/client-web" && ./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/vite build --logLevel error
	@echo "Built $(CLIENT_COMMIT)"

## Stack: one compose file (docker/docker-compose.yml) for dev and prod
# Usage: make game <setup|up|db|down|reset|owner|backup|verify|restore|pitr-verify|pitr-restore>
#   setup   docker/.env from .env.example with fresh secrets (Google sign-in values carried over);
#           a database made with the old secrets is wiped too, after asking
#   up      database, migrations (seeds on a fresh database), then every service, rebuilt
#   down    stop every service; the data stays
#   reset   wipe the database and storage back to the migrations and seeds, then up (asks first)
#   owner   first dashboard owner, random password shown once: make game owner EMAIL=<address>
#   backup  copy the database to docker/backups; verify and restore take FILE=<path>
#   pitr-verify, pitr-restore  the continuous backup at any minute: AT="2026-12-23 10:00:00+07"
# CONFIRM=1 answers the questions. The Supabase CLI and MCP talk to the same containers.
GAME_SUBCMDS := setup up db down reset owner backup verify restore pitr-verify pitr-restore
game: ## The stack: make game <setup|up|db|down|reset|owner|backup|verify|restore|pitr-verify|pitr-restore>
	@set -e; \
	cmds="$(filter-out game,$(MAKECMDGOALS))"; \
	if [ -z "$$cmds" ]; then echo "usage: make game <setup|up|db|down|reset|owner|backup|verify|restore|pitr-verify|pitr-restore>"; exit 2; fi; \
	for cmd in $$cmds; do sh docker/utils/game.sh $$cmd; done

$(GAME_SUBCMDS):
	@:

## Run modes
run-main: build ## Run as main server (registry + auth)
	MCGAME_GATEWAY_MODE=main ./$(BINARY_PATH)

run-line: build ## Run as line server (game server)
	MCGAME_GATEWAY_MODE=line ./$(BINARY_PATH)

## Proto generation (requires protoc)
proto: ## Generate gRPC code from proto files
	@mkdir -p api/proto/lineserver/v1
	protoc --go_out=. --go_opt=paths=source_relative \
		--go-grpc_out=. --go-grpc_opt=paths=source_relative \
		api/proto/lineserver/v1/lineserver.proto

## Clean
clean: ## Clean build artifacts
	@rm -rf bin/
	@rm -f $(COVERAGE_FILE) $(COVERAGE_HTML)
	@echo "Clean complete"

## Load test
loadtest-up: ## Start the separate load test stack (then docker/loadtest/run.sh)
	@sh docker/loadtest/up.sh

loadtest-down: ## Remove the load test stack and its data
	@docker compose -f docker/loadtest/docker-compose.yml down -v

## Help
help: ## Show this help message
	@echo "MCGame Server - Available targets:"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'
	@echo ""
	@echo "Examples:"
	@echo "  make build          # Build the server"
	@echo "  make test           # Run all tests"
	@echo "  make test-coverage  # Run tests with coverage"
	@echo "  make game setup     # docker/.env with fresh secrets"
	@echo "  make game up        # Start the stack (database, migrations, every service)"
	@echo "  make client         # The game in the browser at http://127.0.0.1:5191"
	@echo "  make game down      # Stop the stack"
	@echo "  make game reset     # Database back to migrations + seeds"
