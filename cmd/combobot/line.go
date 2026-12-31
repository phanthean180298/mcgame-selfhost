// One connection to the game: calls that wait for their answer, and the events in between.
package main

import (
	"crypto/md5"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net"
	"sync/atomic"
	"time"

	"github.com/sirupsen/logrus"
	"github.com/yutopp/go-amf0"
	"mcgame-server/pkg/rtmp"
	rtmpmsg "mcgame-server/pkg/rtmp/message"
)

const (
	address      = "127.0.0.1:1935"
	testPassword = "123456"
	answerIn     = 20 * time.Second
	enterPause   = time.Second
	longestLine  = 1500
)

type event struct {
	name string
	args []any
}

type line struct {
	rtmp.DefaultHandler
	conn   *rtmp.ClientConn
	sent   atomic.Int64
	events chan event
	raw    bool
	who    string
}

func (l *line) OnUnknownCommandMessage(_ uint32, cmd *rtmpmsg.CommandMessage) error {
	if l.raw {
		text := fmt.Sprintf("%s %s %d %v", l.who, cmd.CommandName, cmd.TransactionID, cmd.DecodedArgs)
		fmt.Println(text[:min(len(text), longestLine)])
	}
	select {
	case l.events <- event{cmd.CommandName, cmd.DecodedArgs}:
	default:
	}
	return nil
}

func (l *line) ask(method string, args ...any) (map[string]any, error) {
	got, err := l.conn.Ask(method, 5+l.sent.Add(1), answerIn, args...)
	if l.raw {
		text := fmt.Sprintf("%s ANSWER %s %v %v", l.who, method, got, err)
		fmt.Println(text[:min(len(text), 4*longestLine)])
	}
	if err != nil {
		return nil, err
	}
	for _, value := range got {
		if fields := object(value); fields != nil {
			return fields, nil
		}
	}
	return map[string]any{}, nil
}

func (l *line) await(name string, limit time.Duration) ([]any, error) {
	deadline := time.After(limit)
	for {
		select {
		case e := <-l.events:
			if e.name == name {
				return e.args, nil
			}
		case <-deadline:
			return nil, fmt.Errorf("%s did not come", name)
		}
	}
}

func (l *line) forget() {
	for {
		select {
		case <-l.events:
		default:
			return
		}
	}
}

func (l *line) close() { _ = l.conn.Close() }

func enter(account string, characterID int64, raw bool) (*line, error) {
	quiet := logrus.New()
	quiet.SetOutput(io.Discard)
	l := &line{events: make(chan event, 4096), raw: raw, who: account}
	conn, err := rtmp.DialWithDialer(&net.Dialer{Timeout: 10 * time.Second}, "rtmp", address, &rtmp.ConnConfig{Logger: quiet, Handler: l})
	if err != nil {
		return nil, err
	}
	l.conn = conn
	digest := md5.Sum([]byte(testPassword))
	err = conn.Connect(&rtmpmsg.NetConnectionConnect{
		Command: rtmpmsg.NetConnectionConnectCommand{App: "line1", TCURL: "rtmp://" + address + "/line1"},
		ExtraArgs: []any{amf0.ECMAArray{
			"0": "L", "1": account, "2": hex.EncodeToString(digest[:]), "3": "", "4": "false", "5": 1.0, "6": 0.0,
		}},
	})
	steps := []struct {
		method string
		args   []any
	}{{"sendCharList", nil}, {"chooseCharactor", []any{float64(characterID)}}, {"sceneLogin", nil}}
	for _, s := range steps {
		if err != nil {
			break
		}
		time.Sleep(enterPause)
		err = conn.Call(s.method, 5+l.sent.Add(1), s.args...)
	}
	if err != nil {
		l.close()
		return nil, errors.Join(errors.New("sign in"), err)
	}
	time.Sleep(2 * enterPause)
	l.forget()
	return l, nil
}
