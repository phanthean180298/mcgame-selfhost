// Writes the TypeScript types of the browser protocol to the file named as the only argument.
package main

import (
	"fmt"
	"os"

	"mcgame-server/internal/presentation/play"
)

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: protogen <file.ts>")
		os.Exit(2)
	}
	if err := os.WriteFile(os.Args[1], []byte(play.TypeScript()), 0o644); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
