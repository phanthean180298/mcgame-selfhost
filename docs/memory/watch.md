# Shared addresses, bots, warning mails

Decided by Phan on 25 Dec 2026: outside tools and many accounts are reported, the built-in Auto button is allowed, nothing may cost much CPU. Nobody is locked automatically.

## Address of a player

- `pkg/clientaddr`: `X-Real-IP` and the PROXY protocol are believed only from our own network. Used by `/play`, `/account/` and the game port.
- **`/remote` of client-web is not in the Go server yet** (only the dev bridge `client-web/tools/bridge`, which connects from this machine). Whoever writes it must call `Connection.SetRemoteIP(clientaddr.OfRequest(...))` as `/play` does.
- Docker on the Mac shows `172.18.0.1` for everybody. Addresses of our own network never raise an alert and cannot be blocked. **To try on the rented machine:** sign in from two networks and compare `login_history`. Behind a tunnel or CDN, nginx also needs `set_real_ip_from` and `real_ip_header`.

## Round of five minutes (`internal/application/watch`)

1. `Server.TakeRhythms` hands over the pace of each connection (`internal/domain/watch/rhythm.go`): four methods, last time, usual pause, share of pauses within 5% (or 20 ms) of it. No call is stored. Calls paced by the client itself (walking, `battleUpdateCmd`, cooking all, harvesting all) are left out in `pacedByClient`; add new ones there.
2. `Judge` gives points: even pace (85% of 40 or more pauses) for 20 minutes 60, for an hour 80; 16 hours without a rest of 30 minutes 30; three or more accounts at one address doing the same amount of the same for 30 minutes 30. An alert needs 60, so Auto alone, however long, is never enough.
3. `check_shared_addresses`: more than 5 accounts signed in from one address in 24 hours, one alert per address.
4. `claim_alert_mails`, then a mail campaign with the reference `alert-mail:<id>`.

Settings in `server_settings` (Cấu hình game, live): `alert_address_accounts` 5, `alert_long_hours` 16, `alert_bot_score` 60. 0 turns one off. The points are proposals, not measured on real players.

## Tables

`address_rules` (pass or block, block 1 hour to 30 days, never for our own network), `player_alerts` (new, ignored, handled; a decided one stays quiet for 7 days), `alert_mail_rules` (text and switch, both off), `alert_mails`. Mails go out 7 days after the first round at the earliest, one a day for each kind and account, to the character played last. Text may hold `{ten}` only.

A block stops new sign-ins (`ErrAddressBlocked`, written to `login_history` as `address_blocked`); people already playing stay.

Kept for `audit_retention_days`, at least 180 days, like the sign-ins; closing an account erases its alerts, mails and its place in the evidence. The download of personal data (`export_account`) does not list alerts: question for the lawyer.

## Dashboard

An ninh: `/dashboard/alerts`, `/dashboard/addresses`, operators only. APIs `/api/alerts`, `/api/alerts/[id]`, `/api/alerts/mails`, `/api/addresses`, `/api/addresses/accounts`, `/api/addresses/rules/[id]`.

## Measured and not measured

- One call costs 40 ns and no memory; judging 1,000 players takes 0.4 ms every five minutes (Go benchmarks, 26 Dec 2026).
- The server log of 23 to 25 Dec: the steadiest series of any one method had 46% of its pauses within 3%, below the 85% needed. The log does not say which of them came from Auto.
- Not measured: a run with 1,000 bots before and after, and Auto in the game for an hour. A tool that varies its pauses by more than about 5% is not caught by the pace, only by the other signs.
