# Compliance: identity, play time, documents

Requirements, articles and open legal questions: [table](../research/2026-12-23_02_VIETNAM_COMPLIANCE_RESEARCH.md). Not legal advice.

## Identity

- `internal/domain/identity`: full name, birth date, phone, guardian. Under 16 only with a guardian of 18 or more. An unreadable birth date counts as a minor.
- Sealed with AES-256-GCM, bound to the account id, in `public.account_identity`. The phone is otherwise only a keyed digest, `accounts.phone_key`: unique, enough for password reset. One phone, one account.
- Key: `GAME_IDENTITY_KEY` in `docker/.env`, made by `make game up`. **Losing it loses every identity for good; changing it does the same.** Copy it off this machine, apart from the backups.
- The pending registration in Redis holds only the sealed record. The fake SMS sender writes the phone to the log; it is refused in production.
- `submitAddict` stays without effect: identity is only taken on the account pages, where the phone is verified and consent is stored.

## Play time

- `internal/application/playtime`: every 30 s, seconds per account and Vietnamese day in `public.play_time`. Signing in again or a restart does not reset it. An account seen since the last round is still charged.
- Every 30 minutes: the health warning, to everybody. Under 18: a word 5 minutes before the limit, then the session ends (`onKickChar` 3, `play_time_over` in the browser protocol) and sign-in is refused until midnight.
- `server_settings`: `minor_daily_minutes` 60, `identity_required` false, `age_rating` "16+" (proposal). **`identity_required` must be true before opening:** until then an account without identity has no limit.
- 180 minutes over all games needs nothing more while there is one game.

## Switches

`game_tuning`: `feature_trade_enabled`, `feature_auction_enabled`, `feature_gold_transfer_enabled`. Off in the seed, and off when the row is missing. Trade and gold transfer are on in the local test database since 2026-12-26 (Phan: "Bật phần giao dịch, đây là máy chủ test"); the seed stays off, and it must be off again before outsiders play unless the lawyer confirms. Gold inside a trade needs both trade and gold transfer. Not covered by a switch: guild bank and mail, which can also carry items between players [lawyer].

## Data rights

- `/account/data`: JSON of everything tied to the account, password needed. `/account/close`: closed at once.
- Erased 180 days after closing by the daily cleanup (`public.erase_closed_accounts`): identity, play time, sign-ins, alerts and warning mails, support, chat, names. Ledgers stay, ids only. Backups keep the old state for up to 14 days more.
- Not built: correcting an identity, withdrawing consent without closing. Both go through support by hand.
- Documents: `internal/infrastructure/accounthttp/documents/*.md`, shown with a draft notice. After the lawyer's changes: new `DocumentsVersion` in `internal/application/account/personal_data.go`, and remove the notice in `document.html`.

## Checked live, 2026-12-23

Child registered by a guardian, warned, sent away at 60 minutes, refused afterwards, data downloaded, account closed and erased. This found that the first connection after a start had id 0 and could never be kicked, by a ban either; ids now start at 1.
