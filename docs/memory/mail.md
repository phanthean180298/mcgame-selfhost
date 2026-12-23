# Mail (2026-12-23)

## Rules

- **Between players:** text only. A payload carrying money, gold, COD or an item id is refused with a red message. Attachments between players would need the sender's assets taken in the same transaction; not built.
- **System mail:** money, gold and one item stack. Sent from the dashboard page System Mail (`operator` role and a reason), stored in `player.mail_campaigns`, delivered by `mail.Service.Run` in batches of 500.
- **Limits** (`internal/application/mail/types.go`): 100 mails per mailbox for player mail (system mail always arrives), 50 sent per day, subject 50 and text 500 characters. An unread mail lives 30 days, a read one 10 more days, the same as `GamePredef.MAILDATE`.
- **Deleting** only sets `deleted_at`; `purge_old_mails` removes rows after the log retention (at least 180 days).
- The client shows the text as HTML, so `payload.go` escapes `<`, `>` and `&`.

## Paid once

- `player.claim_mail` locks the mail row, checks the items against the attachment, pays the wallet, inserts the items and marks the mail in one transaction. Ledger reason `mail:<id>`.
- `PlayerCache.Grant` is the shared step for giving assets to an online player: lock and flush the save, pick bag slots, call the database, then change memory. Use it for gift codes and other rewards too, with `item.Service.BuildGrantItems` and `player.insert_bag_items`.
- One mail per campaign and player (`mails_campaign_recipient_key`); the campaign position moves in the same transaction as the batch, so a restart continues where it stopped. The dashboard sends a `reference`; the same reference is never sent twice.

## RPC

| Call | Answer |
|---|---|
| `showMailP()` | `{mailList: {id: mail}, currentTime}` |
| `addMail(name, mail, passHash)` | no responder; callback `onAddMail` to both players, or `{id: -1, type: "noSuchReceiver" / "overMaxMail"}` |
| `setReadDate(id)` | `{id, newDate}` |
| `takeMail(id)` | the id, also when already claimed; 0 when refused |
| `delMail(id)` / `delMails(ids)` | the id / the deleted ids |

`getMail` is not called by the client and has no handler.

## Not confirmed

- `CallBack.as` could not be decompiled, so the callback name `onAddMail` comes from the panel method of the same name. If it is wrong, new mail still shows when the mailbox is opened.
- Mail has not been tried in the real Flash client.
- If the database connection drops exactly while a claim is committing, the server sees an error although the claim was stored. The items appear at the next login, but the currency can be overwritten by the next save. Support can see it: a `mail:<id>` ledger row followed by a drop.

## Tests

`MCGAME_TEST_DB_URL` runs the rolled-back tests. The 50-claim race commits, so it needs `MCGAME_TEST_SCRATCH_DB_URL`, a throwaway copy made with `pg_dump -s -n player -n public`.
