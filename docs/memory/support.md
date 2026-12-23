# Support and chat moderation (2026-12-23)

## Player side

- The client has no button that opens a GM contact. Players write `/gm <text>` or `/baocao <name> <reason>` in the chat box, or send a mail to `GM`. The RPC `chatGM` stores a request too, always for the connection's own character.
- Limits per account: 3 open requests, 10 a day (`internal/application/support/service.go`). A muted player can still ask for help.
- The answer arrives as a system mail with sender `GM`.

## Staff side

- Dashboard page Support (`support` role) lists requests and answers them. A request can be answered once; the answer and the mail are one transaction, logged as `answer_support`.
- Player page, card Chat access: `mute_chat`, `unmute_chat`, reason required. A mute covers the whole account: chat, whispers and player mail. It ends by itself.

## Text rules (`internal/application/moderation`)

- The client renders chat as HTML. Only `b`, `i`, `u` and `font color` pass; images and links are removed. Item links use `[@...]`, not tags, and are kept.
- At most 200 visible characters. Banned words are masked as whole words in chat, whispers and mail.
- The word list is the setting `banned_words` (Game Config, group gm), separated by `|`.
- A new character cannot use a banned word, `gm`, `admin`, `hệ thống` and similar, or `< > | & " ' [ ] @`.

## Paid channels

- World chat: free once every 5 minutes per character, as the client says, otherwise one Loa (719). Before this change a player without a Loa was warned but the message was still sent.
- Headline channel (6): needs item 2297. It used to be free for everyone.

## Not tried

The real Flash client. Whispers still ignore the block list, and only `say` has a delay between messages.
