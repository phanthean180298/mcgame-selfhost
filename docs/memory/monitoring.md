# Monitoring and alerts

- Metrics: `http://127.0.0.1:2112/metrics` (`internal/infrastructure/metrics`, gauges in `cmd/gameserver/monitoring.go`): calls by method and outcome, call time, save time, failed saves, open connections, characters online and cached, database connections in use and waits, balances that differ from the ledger. A method name is a label only when a handler exists, because the client chooses it.
- Health: `/health` on the admin port answers 200 or 503 with `{"ok":false,"checks":{"redis":false}}`. Checks: database, Redis, saves (last round stored everyone and is not late), ledger (compared once an hour). The reason is only in the server log.
- Alerts: the `mcgame-watchdog` container (`cmd/watchdog`) asks for the health every 15 seconds and looks at the backup stamp. It speaks after two failed checks and once more when the part works again. Set `ALERT_WEBHOOK_URL` in `docker/.env` (Slack, Discord, or Telegram `sendMessage` plus `ALERT_CHAT_ID`); empty means the log only. It runs on the same machine, so it cannot report that the machine itself is down: that needs an outside uptime check.
- A handler that panics is answered as an error and logged with its stack; the player stays connected.
- Not there: Prometheus and Grafana. Their images were not approved for download yet. Revenue is not measured because there are no payments.
- Rehearsed on 2026-12-23: Redis stopped, alert after 19 s; Postgres stopped, alert after 27 s; both ends reported.
