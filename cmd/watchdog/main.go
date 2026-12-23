// Watchdog: asks the game server for its health, checks that backups are fresh, and tells a chat
// channel when a part breaks and when it works again. It runs as its own container, so it also
// notices when the game server is gone. With -once it checks the server once and exits 0 or 1,
// which is the container health check.
//
// Environment: HEALTH_URL, ALERT_WEBHOOK_URL (Slack, Discord or Telegram sendMessage),
// ALERT_CHAT_ID (Telegram only), BACKUP_STAMP (file touched every minute while
// the continuous backup is up to date).
package main

import (
	"context"
	"flag"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"
)

const checkEvery = 15 * time.Second

func main() {
	once := flag.Bool("once", false, "check the server once and exit")
	flag.Parse()

	watch := newWatch(os.Getenv("HEALTH_URL"), os.Getenv("BACKUP_STAMP"))
	if *once {
		if len(watch.serverProblems(context.Background())) > 0 {
			os.Exit(1)
		}
		return
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	notify := newNotifier(os.Getenv("ALERT_WEBHOOK_URL"), os.Getenv("ALERT_CHAT_ID"))
	alerts := newAlerts()
	ticker := time.NewTicker(checkEvery)
	defer ticker.Stop()
	for {
		for _, message := range alerts.update(watch.problems(ctx)) {
			log.Print(message)
			if err := notify.send(ctx, message); err != nil {
				log.Printf("alert not delivered: %v", err)
				alerts.retry(message)
			}
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
