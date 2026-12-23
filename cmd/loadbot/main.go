// Load and garbage tests against the throwaway stack of docker/loadtest. The bots speak the browser
// protocol of docs/protocol; the garbage test speaks RTMP like the Flash client. Only addresses of
// this machine and of the load test network are accepted, so it cannot be turned on a real server.
//
//	loadbot -mode create -bots 1000    one character for each account
//	loadbot -mode play -bots 100,500,1000 -for 3m    steps, one report line per step
//	loadbot -mode garbage -methods bin/methods.txt    wrong arguments to every call
package main

import (
	"flag"
	"fmt"
	"net"
	"os"
	"strconv"
	"strings"
	"time"
)

var ownHosts = map[string]bool{"127.0.0.1": true, "localhost": true, "server": true}

type options struct {
	mode    string
	play    string
	rtmp    string
	metrics string
	methods string
	bots    []int
	hold    time.Duration
	joining int
	chat    time.Duration
	calls   int
}

func main() {
	o := options{}
	bots := ""
	flag.StringVar(&o.mode, "mode", "play", "create, play or garbage")
	flag.StringVar(&o.play, "play", "127.0.0.1:18082", "address of the browser gateway")
	flag.StringVar(&o.rtmp, "rtmp", "127.0.0.1:19350", "address of the RTMP port")
	flag.StringVar(&o.metrics, "metrics", "127.0.0.1:12112", "address of the metrics page")
	flag.StringVar(&o.methods, "methods", "bin/methods.txt", "file with one call name per line")
	flag.StringVar(&bots, "bots", "100", "players online, several steps separated by commas")
	flag.DurationVar(&o.hold, "for", 2*time.Minute, "how long each step is measured")
	flag.IntVar(&o.joining, "joining", 20, "players signing in per second")
	flag.DurationVar(&o.chat, "chat", time.Minute, "pause between two chat lines of one player")
	flag.IntVar(&o.calls, "calls", 0, "garbage: stop after this many calls, 0 sends all")
	flag.Parse()

	if err := run(o, bots); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(o options, bots string) error {
	for _, address := range []string{o.play, o.rtmp, o.metrics} {
		host, _, err := net.SplitHostPort(address)
		if err != nil || !ownHosts[host] {
			return fmt.Errorf("%s is not the load test server", address)
		}
	}
	for _, text := range strings.Split(bots, ",") {
		count, err := strconv.Atoi(strings.TrimSpace(text))
		if err != nil || count < 1 {
			return fmt.Errorf("bad number of bots %q", text)
		}
		o.bots = append(o.bots, count)
	}
	switch o.mode {
	case "create":
		return createCharacters(o)
	case "play":
		return runSteps(o)
	case "garbage":
		return garbage(o)
	default:
		return fmt.Errorf("unknown mode %q", o.mode)
	}
}
