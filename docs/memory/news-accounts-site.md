# Announcements, account view, web posts

Prompt 7 of the dashboard, 26 Dec 2026. Migration `20261225173812`. Ranking: [gift-codes-ranking.md](gift-codes-ranking.md).

## Announcements

- Tables `public.announcements` and `announcement_sends` (one row for each announcement and due time, unique). The dashboard only writes the announcement; `internal/application/announce` asks `public.claim_announcements()` every 5 seconds.
- Taking and marking is one statement, so a restart or a second line sends nothing twice. If the server stops between taking and sending, it is **not** sent again, and the page says that nobody knows whether it arrived ("at most once").
- Due for more than 10 minutes (server was down): not sent; the page says so. A repeat goes on with its next time.
- Kinds: `middle` → `onSystemMidMsg`, `chat` → `onSystemSay`, `login` → `onSystemMidMsgOrNote` after the character is chosen, next to the banner of `server_settings`. At most 3 login texts at once.
- **One server only:** the server that takes it tells its own players. With several `line` processes, players on the others would not hear it; send it on through Redis before splitting.
- "Người đang chơi" is the number of characters online at that moment, not proof that each client showed it.
- Text: one line, 200 characters, no `< > &` and no `[@`, because the original client reads HTML and link marks. Checked in the dashboard and by the table.
- Repeat 5 minutes to 7 days; repeat and login texts need an end; at most 90 days ahead.

## Accounts

`/dashboard/accounts` (operators, since it shows addresses): `public.search_accounts` by account name, character name, id or address; filters online, banned, new alert. Online comes from the game server; when it does not answer, the page says so and the online filter is refused. `public.account_overview` gives characters, addresses, alerts, donate, mails and bans. Kept ranking results lose the name when an account is erased (`erase_closed_accounts`).

## Web posts

- `public.site_posts`, page `/dashboard/site-posts` (operators). Kinds news, event, guide, banner, link; status draft, published, hidden.
- The writer types text with a few marks (`##`, `-`, `**`, `[text](address)`). `renderBody` in `dashboard/src/lib/site-posts.ts` escapes everything first and builds the HTML itself; addresses must be `https://` or start with one `/`. The preview uses the same code.
- Read-only API, no sign-in: `GET /site/posts?kind=&page=` (20 a page, without HTML) and `GET /site/posts/{slug}`. `published_site_posts` gives only published posts whose time has come; anything else is 404. Kept in memory for 30 seconds, and 30 seconds in the browser. nginx passes `/site/` on to port 8081.
- The home page itself is not built.

- The posts are served also while the account pages are off (`GAME_ACCOUNT_PAGES`, off by default); then `/account/` answers 404. Before 26 Dec 11:00 both were off together and `/site/` answered 502.

## Tried on the running game, 26 Dec 2026

With the test character BotNguyenLieu on server image `9b625671`: an announcement of each kind arrived once; hiding a name, refreshing and showing it again changed the board at once; two gift bags gave what `data.bag_contents` says; a shop purchase took the right price.

On image `e85d48dd`, through nginx: a published post is readable, a draft and a post with a later time give 404, a deleted one is gone within half a minute, `/account/` stays off.

Not tried yet: the four pages after signing in, a repeated announcement in the game.
