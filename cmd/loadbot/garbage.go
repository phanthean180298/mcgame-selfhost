// Sends wrong arguments to every call name over RTMP, from many signed-in characters, and reads the
// result from the server's counters: which calls panicked, which failed on the server's side, and
// how many names were never reached because of the call limits. The server log has the stacks.
package main

import (
	"context"
	"crypto/md5"
	"encoding/hex"
	"fmt"
	"io"
	"math"
	"math/rand/v2"
	"net"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"mcgame-server/pkg/rtmp"
	rtmpmsg "mcgame-server/pkg/rtmp/message"

	"github.com/sirupsen/logrus"
	"github.com/yutopp/go-amf0"
)

const (
	firstGarbage = 10
	garbageBots  = 200
	callPause    = 40 * time.Millisecond
	enterPause   = 1500 * time.Millisecond
	repeated     = 8
)

var rpcCounter = regexp.MustCompile(`^mcgame_rpc_requests_total\{method="([^"]*)",outcome="([^"]*)"\}$`)

type call struct {
	method string
	args   []any
}

func garbageArgs() [][]any {
	values := []any{
		nil, true, "", "abc", "-1", "99999999999999999999", strings.Repeat("x", 20000),
		0.0, 1.0, 2.0, -1.0, 0.5, -99999999999.0, 1e300, math.NaN(), math.Inf(1), math.Inf(-1),
		[]any{}, []any{nil, "a", -1.0}, map[string]any{}, map[string]any{"id": -1.0, "x": "a", "num": math.NaN(), "sid": nil},
		amf0.ECMAArray{"0": "a", "1": -5.0},
	}
	sets := [][]any{{}}
	for _, value := range values {
		sets = append(sets, []any{value}, slices.Repeat([]any{value}, repeated), append([]any{1.0}, slices.Repeat([]any{value}, repeated)...))
	}
	return sets
}

func garbage(o options) error {
	raw, err := os.ReadFile(o.methods)
	if err != nil {
		return err
	}
	methods := strings.Fields(string(raw))
	var calls []call
	for _, method := range methods {
		for _, args := range garbageArgs() {
			calls = append(calls, call{method: method, args: args})
		}
	}
	rand.Shuffle(len(calls), func(i, j int) { calls[i], calls[j] = calls[j], calls[i] })
	if o.calls > 0 {
		calls = calls[:min(o.calls, len(calls))]
	}
	fmt.Printf("%d names, %d calls\n", len(methods), len(calls))

	before := scrape(o.metrics)
	queue := make(chan call)
	var bots sync.WaitGroup
	s := newStats()
	for number := 1; number <= garbageBots; number++ {
		bots.Go(func() { throw(o, s, number, queue) })
	}
	for _, c := range calls {
		queue <- c
	}
	close(queue)
	bots.Wait()
	time.Sleep(3 * time.Second)
	after := scrape(o.metrics)
	if len(after) == 0 {
		return fmt.Errorf("the server is gone")
	}
	report(methods, before, after)
	s.print("garbage", garbageBots, 0)
	return nil
}

func throw(o options, s *stats, number int, queue <-chan call) {
	characterID, err := characterOf(o, s, number)
	if err != nil {
		s.failed(err.Error())
	}
	var client *rtmp.ClientConn
	sent := int64(firstGarbage)
	for c := range queue {
		sent++
		for client == nil {
			var err error
			if client, err = enterByRTMP(o.rtmp, number, characterID); err != nil {
				s.failed("sign in: " + err.Error())
				client = nil
				time.Sleep(time.Second)
			}
		}
		if err := client.Call(c.method, sent, c.args...); err != nil {
			s.failed("lost with its connection: " + err.Error())
			_ = client.Close()
			client = nil
		}
		time.Sleep(callPause)
	}
	if client != nil {
		_ = client.Close()
	}
}

func characterOf(o options, s *stats, number int) (float64, error) {
	ctx := context.Background()
	c, err := dial(ctx, o.play, s)
	if err != nil {
		return 0, err
	}
	defer c.close()
	list, err := c.signIn(ctx, number)
	if err != nil {
		return 0, err
	}
	if len(list.Characters) == 0 {
		return 0, fmt.Errorf("no character, run -mode create first")
	}
	return strconv.ParseFloat(list.Characters[0].ID, 64)
}

func enterByRTMP(address string, number int, characterID float64) (*rtmp.ClientConn, error) {
	quiet := logrus.New()
	quiet.SetOutput(io.Discard)
	client, err := rtmp.DialWithDialer(&net.Dialer{Timeout: 10 * time.Second}, "rtmp", address, &rtmp.ConnConfig{Logger: quiet})
	if err != nil {
		return nil, err
	}
	digest := md5.Sum([]byte(password))
	err = client.Connect(&rtmpmsg.NetConnectionConnect{
		Command: rtmpmsg.NetConnectionConnectCommand{App: "line1", TCURL: "rtmp://" + address + "/line1"},
		ExtraArgs: []any{amf0.ECMAArray{
			"0": "L", "1": accountName(number), "2": hex.EncodeToString(digest[:]), "3": "", "4": "false", "5": 1.0, "6": 0.0,
		}},
	})
	if err != nil {
		_ = client.Close()
		return nil, err
	}
	for i, step := range []call{{"sendCharList", nil}, {"chooseCharactor", []any{characterID}}} {
		if err := client.Call(step.method, int64(5+i), step.args...); err != nil {
			_ = client.Close()
			return nil, err
		}
		time.Sleep(enterPause)
	}
	return client, nil
}

func report(methods []string, before, after map[string]float64) {
	outcomes := map[string]float64{}
	reached := map[string]bool{}
	bad := map[string][]string{}
	for name, value := range after {
		parts := rpcCounter.FindStringSubmatch(name)
		if parts == nil || value == before[name] {
			continue
		}
		change := value - before[name]
		outcomes[parts[2]] += change
		reached[parts[1]] = true
		if parts[2] == "panic" || parts[2] == "failed" {
			bad[parts[2]] = append(bad[parts[2]], fmt.Sprintf("%s:%.0f", parts[1], change))
		}
	}
	var missed []string
	for _, method := range methods {
		if !reached[method] {
			missed = append(missed, method)
		}
	}
	fmt.Println("outcomes:", outcomes)
	for _, kind := range []string{"panic", "failed"} {
		slices.Sort(bad[kind])
		fmt.Printf("%s, %d names: %s\n", kind, len(bad[kind]), strings.Join(bad[kind], " "))
	}
	fmt.Printf("never reached, %d names: %s\n", len(missed), strings.Join(missed, " "))
}
