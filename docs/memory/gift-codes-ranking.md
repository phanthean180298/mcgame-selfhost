# Gift codes and ranking (2026-12-23)

## Gift codes

- RPC `uc(code)`; the answer is a red message (`onRedMsg`). The client only sends a code that starts with N, G, D, A or O, or has exactly 9 characters (`dashboard/src/lib/gift-code-format.ts`).
- `player.redeem_gift_code` checks the dates, the total and the uses per account, then pays by mail, in one transaction. The limit counts per account, not per character.
- 10 wrong codes per account per hour, then the account has to wait.
- Rewards: `silver`, `gold`, `item`. The other types the page used to offer were never paid, so they were removed.
- The dashboard writes the campaign with the signed-in user's own database rights: RLS `is_admin()` needs the operator or owner role and the second login step. Item names are read with the server-side client, because signed-in users cannot read schema `data`.

- Since 30 Dec 2026 a campaign counts uses per account or per character: [reward-tables.md](reward-tables.md).

## Ranking

- RPC `rankGet`: boards `exp`, `money`, `pop`, `achPoint`, 50 rows, kept in memory and refreshed every 10 minutes. GM and banned accounts are left out.
- The other boards the client asks for (combat power, battle merit, weekly and monthly popularity, treasure hunt) have no data on the server and return an empty list.
- `GetGuildWarRank` used to return three invented guilds; it is empty now.
- Cost with 100,000 characters: `exp` 134 ms, `money` 73 ms (parallel seq scan on `character_wallet` and a sort, 64 ms), once per refresh. An index is not worth the write cost at this size.

## Not tried

The real Flash client.

## Ranking on the dashboard (2026-12-26)

- `/dashboard/rankings`: the four boards from the database, refresh of the boards in the game (`POST /api/admin/rankings/refresh`), scores cannot be edited.
- `nineBoss` is a fifth board (highest floor ever beaten in Kiếp nạn Vô Ưu, from `player.character_activity_states`). `getNineBossRankByClient` answers it in the shape of the original; the board across servers stays empty. It used to answer made-up names.
- Hidden characters (`player.ranking_hidden`, reason required) are left out by `player.ranking_board`. The game picks it up within 10 minutes or at the button.
- A result is kept by `player.take_ranking_snapshot` (50 places). `player.reward_ranking` makes one mail campaign for each group of places, reference `ranking:<result>:<group>`, once for each result. Hidden and banned characters get nothing. Item codes are checked in the API. Operators, with a reason, like sending mail.
