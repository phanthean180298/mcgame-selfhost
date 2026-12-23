// rpccoverage compares the RPC names the Flash client calls with the names the server registers.
// It prints totals, then the calls nobody answers, the empty replies (handlers/stub) and the
// starter data (activity/backlog_panels.go). Build: go build -o bin/rpccoverage ./cmd/rpccoverage
package main

import (
	"flag"
	"fmt"
	"io"
	"maps"
	"os"
	"slices"
	"sort"
)

type report struct {
	client, server         int
	missing, stub, starter []string
	both                   []string
	unused                 []string
}

func main() {
	client := flag.String("client", "docs/client", "decompiled client directory")
	server := flag.String("server", "internal/presentation/rtmp", "RPC handler directory")
	unused := flag.Bool("unused", false, "also list names the client never calls")
	names := flag.Bool("names", false, "print only the names the server registers, one per line")
	flag.Parse()

	if *names {
		if err := printNames(*client, *server); err != nil {
			fmt.Fprintln(os.Stderr, "rpccoverage:", err)
			os.Exit(1)
		}
		return
	}
	result, err := buildReport(*client, *server)
	if err != nil {
		fmt.Fprintln(os.Stderr, "rpccoverage:", err)
		os.Exit(1)
	}
	result.print(os.Stdout, *unused)
}

func printNames(clientDir, serverDir string) error {
	calls, err := scanClient(clientDir)
	if err != nil {
		return err
	}
	registered, err := scanServer(serverDir, calls)
	if err != nil {
		return err
	}
	for _, name := range slices.Sorted(maps.Keys(registered)) {
		fmt.Println(name)
	}
	return nil
}

func buildReport(clientDir, serverDir string) (report, error) {
	calls, err := scanClient(clientDir)
	if err != nil {
		return report{}, err
	}
	registered, err := scanServer(serverDir, calls)
	if err != nil {
		return report{}, err
	}

	result := report{client: len(calls), server: len(registered)}
	for name := range calls {
		kinds := registered[name]
		switch {
		case kinds == nil:
			result.missing = append(result.missing, name)
		case kinds[kindReal] && len(kinds) > 1:
			result.both = append(result.both, name)
		case kinds[kindReal]:
		case kinds[kindStarter]:
			result.starter = append(result.starter, name)
		default:
			result.stub = append(result.stub, name)
		}
	}
	for name := range registered {
		if calls[name] == "" {
			result.unused = append(result.unused, name)
		}
	}
	for _, list := range [][]string{result.missing, result.stub, result.starter, result.both, result.unused} {
		sort.Strings(list)
	}
	return result, nil
}

func (r report) print(out io.Writer, withUnused bool) {
	real := r.client - len(r.missing) - len(r.stub) - len(r.starter)
	fmt.Fprintf(out, "client calls: %d\nserver registers: %d\n", r.client, r.server)
	fmt.Fprintf(out, "real handler: %d\nstarter data: %d\nempty reply: %d\nmissing: %d\n",
		real, len(r.starter), len(r.stub), len(r.missing))
	printList(out, "missing", r.missing)
	printList(out, "empty reply (handlers/stub)", r.stub)
	printList(out, "starter data (activity/backlog_panels.go)", r.starter)
	printList(out, "registered twice, real and placeholder", r.both)
	if withUnused {
		printList(out, "registered, never called by the client", r.unused)
	}
}

func printList(out io.Writer, title string, names []string) {
	fmt.Fprintf(out, "\n## %s: %d\n", title, len(names))
	for _, name := range names {
		fmt.Fprintln(out, name)
	}
}
