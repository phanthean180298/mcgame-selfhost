// Everything needed to run the game on one computer. `go run ./cmd/game play` does it all: setup, server, account, client.
// setup, up, down and reset do the same as `make game <setup|up|down|reset>` (docker/utils/game.sh).
// Pure Go, so it runs natively on Windows without make, sh or openssl. Only play and client need Node.js.
// Build: go build -o bin/game ./cmd/game (Windows: -o bin/game.exe). Run from anywhere inside the repo.
// CONFIRM=1 or -y answers the questions.
package main

import (
	"fmt"
	"os"
)

const usage = "usage: game [-y] <play|setup|up|account|client|down|reset>..."

func main() {
	assumeYes := os.Getenv("CONFIRM") == "1"
	var commands []string
	for _, arg := range os.Args[1:] {
		if arg == "-y" || arg == "--yes" {
			assumeYes = true
			continue
		}
		commands = append(commands, arg)
	}
	if len(commands) == 0 {
		fmt.Fprintln(os.Stderr, usage)
		os.Exit(2)
	}
	for _, command := range commands {
		switch command {
		case "play", "setup", "up", "account", "client", "down", "reset":
		default:
			fmt.Fprintln(os.Stderr, usage)
			os.Exit(2)
		}
	}

	stack, err := newStack(assumeYes)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	for _, command := range commands {
		if err := stack.run(command); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
	}
}
