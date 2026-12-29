# Mail (2026-12-23)

## Rules

- **Between players (since 29 Dec 2026, as in the original):** a mail can carry silver, gold, and one thing of the bag or one pet, and can ask for a payment. It follows the switches of the dashboard: everything needs `trade`, silver, gold and payments also need `gold_transfer`. With the switches off only text goes. Text to the support mailbox never carries anything.
- **What may go:** the rules of trade. Bound things and pets, and pets that are out, guard, wear something or hold souls are refused. At most 2,000,000,000 of each currency. A payment without anything in the mail is refused.
- **Payment (Thu phí):** the recipient confirms the price and types the second password; without it `takeMail` refuses. The money reaches the sender in a system mail "Tiền thu phí".
- **Not taken:** a mail that is deleted or runs out with its gift gives everything back to the sender in a system mail "Trả lại: …" (`returned_from` is unique, so only once). A gift of the system is lost when it is deleted, as in the original.
- **System mail:** money, gold and one item stack. Sent from the dashboard page System Mail (`operator` role and a reason), stored in `player.mail_campaigns`, delivered by `mail.Service.Run` in batches of 500.
- **Limits** (`internal/application/mail/types.go`): 100 mails per mailbox for player mail (system mail always arrives), 50 sent per day, subject 50 and text 500 characters. An unread mail lives 30 days, a read one 10 more days, the same as `GamePredef.MAILDATE`.
- **Deleting** only sets `deleted_at`; `purge_old_mails` removes rows after the log retention (at least 180 days).
- The client shows the text as HTML, so `payload.go` escapes `<`, `>` and `&`.

## Paid once

- `player.claim_mail` locks the mail row, checks the items against the attachment, pays the wallet, inserts the items and marks the mail in one transaction. Ledger reason `mail:<id>`.
- `PlayerCache.Grant` is the shared step for giving assets to an online player: lock and flush the save, pick bag slots, call the database, then change memory. Use it for gift codes and other rewards too, with `item.Service.BuildGrantItems` and `player.insert_bag_items`.
- Sending: `PlayerCache.Spend` flushes the save, takes the things out of memory and calls `player.send_parcel`, which takes them from the database and writes the mail in one transaction. Ledger reason `mail_send:<id>`. A refusal puts everything back into memory.
- Taking: `player.claim_parcel` wraps `claim_mail`, takes the payment (`mail_cod:<id>`), writes the mail with the money for the sender and gives the pet back its row, its skills, features and buffs, with the same id.
- A thing keeps stars, holes and stones in `mail_attachments.item`, a pet its rows in `mails.pet`.
- `assets_given_away` counts sent mails and payments, so a restored copy of a player does not bring back what was mailed. `restore_character_snapshot` refuses while a pet of the copy lies in a mail.
- One mail per campaign and player (`mails_campaign_recipient_key`); the campaign position moves in the same transaction as the batch, so a restart continues where it stopped. The dashboard sends a `reference`; the same reference is never sent twice.

## RPC

| Call | Answer |
|---|---|
| `showMailP()` | `{mailList: {id: mail}, currentTime}` |
| `addMail(name, mail, passHash)` | no responder; callback `onAddMail` to both players, or `{id: -1, type: "noSuchReceiver" / "overMaxMail"}` |
| `setReadDate(id)` | `{id, newDate}` |
| `takeMail(id, passHash?)` | the id, also when already claimed; 0 when refused. The password is needed only for a mail with a payment |
| `delMail(id)` / `delMails(ids)` | the id / the deleted ids |

A mail for the client has `codFlag` 1 and `codMoney`/`codGold` while it asks for a payment, `itemType` 39 and `itemId` for a pet, and two keys of our own: `thing` (as in the bag) and `pet` (as in the pet list).

`getMail` is not called by the client and has no handler.

## Not confirmed

- `CallBack.as` could not be decompiled, so the callback name `onAddMail` comes from the panel method of the same name. If it is wrong, new mail still shows when the mailbox is opened.
- Mail has not been tried in the real Flash client.
- If the database connection drops exactly while a claim is committing, the server sees an error although the claim was stored. The items appear at the next login, but the currency can be overwritten by the next save. Support can see it: a `mail:<id>` ledger row followed by a drop.

## Tests

`MCGAME_TEST_DB_URL` runs the rolled-back tests. The races commit, so they need `MCGAME_TEST_SCRATCH_DB_URL`, a throwaway copy made with `pg_dump -s -n player -n public`.

## Client windows (client-web)

- `src/game/parcel.ts` holds the rules (what goes to the server, why a mail cannot go or be taken, the question before a payment), `src/ui/mailWriting.ts` the page "Viết thư", `src/ui/mailPanel.ts` the lists and one letter. All places come from `MailManagerPanel.as` and `MailPanel.as`.
- A thing or a pet is dragged from the bag into the place; a press on the empty place opens the bag, two quick presses take it out. The numbers can be typed only while "Tặng" or "Thu phí" is ticked.
- Taking asks for the second password first (`unlockMoney`), then looks at purse and room, then asks about the payment, in the order of the original.
