// The connection of the bot and the calls of each part. Everything the server sends back is printed, except map noise.
package main

import (
	"crypto/md5"
	"encoding/hex"
	"fmt"
	"io"
	"net"
	"sync/atomic"
	"time"

	"github.com/yutopp/go-amf0"
	"mcgame-server/pkg/rtmp"
	rtmpmsg "mcgame-server/pkg/rtmp/message"

	"github.com/sirupsen/logrus"
)

const (
	testPassword = "123456"
	longestLine  = 420
	enterPause   = time.Second
	short        = 2 * time.Second
	gatherWait   = 11 * time.Second
	kitWait      = 21 * time.Second
	kitSlot      = 1000002
	oreSpot      = 579
	clothSpot    = 493
	plot         = 1708
	crop         = 1229
)

type step struct {
	method string
	args   []any
	wait   time.Duration
}

func click(npc int, wait time.Duration) step { return step{"clickNpc", []any{float64(npc)}, wait} }

func script(name string, wait time.Duration) step { return step{"npcScript", []any{name}, wait} }

func ready(npc int, wait time.Duration) step {
	return step{"onProductReady", []any{map[string]any{"npcId": float64(npc)}}, wait}
}

var parts = map[string][]step{
	"enter": {},
	"buy":   {{"buyAmountItemClient", []any{float64(kitSlot), 1.0}, short}},
	"ore": {
		click(oreSpot, short), ready(oreSpot, 3*kitWait+short), {"onProductCancel", nil, short},
		click(clothSpot, short), ready(clothSpot, kitWait+short), {"onProductCancel", nil, kitWait},
	},
	"stop":  {click(1189, 3*time.Second), {"quitGatheringClinet", nil, kitWait + short}},
	"ripen": {{"ripenImmediately", []any{float64(plot)}, 8 * time.Second}},
	"kit": {
		{"queryHerb", []any{1241.0}, short}, click(1241, kitWait+short), click(1189, kitWait+short),
		click(1189, 3*time.Second), {"onProductCancel", nil, short},
	},
	"gather": {
		{"queryHerb", []any{1241.0}, short}, click(1241, 7*time.Second), click(1241, 7*time.Second), click(1242, short),
		click(1189, gatherWait), click(1189, gatherWait),
	},
	"glove": {click(976, short), {"onProductReady", []any{map[string]any{"npcId": 976.0}}, 12 * time.Second}, {"onProductReady", []any{map[string]any{"npcId": 976.0}}, 12 * time.Second}},
	"farm": {
		script("farm_map_1_0", 3*time.Second), click(plot, short), script(fmt.Sprintf("plant_short_term_%d", plot), short),
		script(fmt.Sprintf("plant_crop_short_%d_%d", crop, plot), short), script(fmt.Sprintf("farm_use_booster_%d", plot), short),
		{"doDoubleHarvest", []any{float64(plot)}, short}, {"doDoubleHarvest", []any{float64(plot)}, short},
		script(fmt.Sprintf("farm_harvest_now_%d", plot), short),
	},
	"harvest": {script(fmt.Sprintf("farm_harvest_now_%d", plot), 8*time.Second), script(fmt.Sprintf("farm_harvest_now_%d", plot), short)},
	"manor": {
		{"getFarmByCid", nil, short}, {"addMineral", []any{1.0, 1.0}, short}, {"harvestMine", []any{1.0}, short},
		{"harvestMine", []any{1.0}, short}, {"getFarmBag", nil, short}, {"getFarmBagAll", nil, short}, {"getFarmBag", nil, short},
	},
}

var noise = map[string]bool{"onLineList": true, "onCreateChars": true, "onSceneEnter": false}

type listener struct{ rtmp.DefaultHandler }

func (l *listener) OnUnknownCommandMessage(_ uint32, cmd *rtmpmsg.CommandMessage) error {
	if noise[cmd.CommandName] {
		return nil
	}
	line := fmt.Sprintf("%s %v", cmd.CommandName, cmd.DecodedArgs)
	if len(line) > longestLine {
		line = line[:longestLine] + "..."
	}
	fmt.Println(time.Now().Format("15:04:05"), line)
	return nil
}

type bot struct {
	conn *rtmp.ClientConn
	sent atomic.Int64
}

func (b *bot) call(method string, args ...any) error {
	return b.conn.Call(method, 5+b.sent.Add(1), args...)
}

func (b *bot) close() { _ = b.conn.Close() }

func enter(characterID int64) (*bot, error) {
	quiet := logrus.New()
	quiet.SetOutput(io.Discard)
	conn, err := rtmp.DialWithDialer(&net.Dialer{Timeout: 10 * time.Second}, "rtmp", address, &rtmp.ConnConfig{Logger: quiet, Handler: &listener{}})
	if err != nil {
		return nil, err
	}
	b := &bot{conn: conn}
	digest := md5.Sum([]byte(testPassword))
	err = conn.Connect(&rtmpmsg.NetConnectionConnect{
		Command: rtmpmsg.NetConnectionConnectCommand{App: "line1", TCURL: "rtmp://" + address + "/line1"},
		ExtraArgs: []any{amf0.ECMAArray{
			"0": "L", "1": botAccount, "2": hex.EncodeToString(digest[:]), "3": "", "4": "false", "5": 1.0, "6": 0.0,
		}},
	})
	for _, s := range []step{{"sendCharList", nil, enterPause}, {"chooseCharactor", []any{float64(characterID)}, enterPause}, {"sceneLogin", nil, 2 * enterPause}} {
		if err == nil {
			err = b.call(s.method, s.args...)
			time.Sleep(s.wait)
		}
	}
	if err != nil {
		b.close()
		return nil, err
	}
	return b, nil
}
