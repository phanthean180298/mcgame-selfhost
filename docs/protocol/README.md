# Browser protocol, version 1

What a browser client needs to know to talk to the game server. It covers: connect, sign in, list, create and
choose a character, enter a map, walk, pass a gate, see others, chat, fight monsters, get rewards, use the bag, and
come back into a running battle after a lost connection.

- Types: [`play.ts`](play.ts). Generated from the server, never edited by hand. Copy or import it.
- This file: order, behaviour and limits.

**If you write the client:** use only this folder. Do not open `docs/client`, `docs/memory`,
`docs/research`, or the Go handlers. If something is missing here, ask for it to be added here.

## Running a server to test against

`make game up` starts everything. The endpoint is `ws://127.0.0.1:8888/play`. It must be switched on in
`docker/.env`: `GAME_BROWSER_GATEWAY=true`, and pages served from another address need
`GAME_BROWSER_ORIGINS=localhost:5173` (comma separated, no scheme). Three local test accounts are
for the client alone: `client1`, `client2` and `client3`, password `123456`. `client3` is there to try creating
characters. On a fresh database none of them has a character. Leave `admin1` and `admin2` to the server's own tests: they sign in with
`takeOver` and would throw you out. All of them come from `supabase/seeds/dev` and do not exist in production.

`client_child`, password `thu-nghiem-1`, is a player under 18, to try the daily limit. It exists only in the database where it
was registered by hand. Two and a half minutes before the end of its day, with the character already in the world:

```bash
docker exec supabase-db psql -U postgres -d postgres -c "insert into public.play_time (account_id, day, seconds) select id, (now() at time zone 'Asia/Ho_Chi_Minh')::date, 3450 from public.accounts where username = 'client_child' on conflict (account_id, day) do update set seconds = excluded.seconds"
```

Within 30 seconds the time is counted again. The same command with `3600` makes the next sign-in answer `play_time_over`, with `0`
the day starts over. The five-minute notice comes only when the count passes 3300, so start from `3280` to see it.

In production the address is `wss://`. The password travels inside the connection, so never use plain
`ws://` anywhere but on your own machine.

## Messages

Every message is one JSON text frame of at most 16 KB.

| Direction | Shape |
| --- | --- |
| Request | `{"id": 7, "op": "world.move", "data": {"x": 10, "y": 20}}` |
| Reply, good | `{"replyTo": 7, "ok": true, "data": {...}}` |
| Reply, refused | `{"replyTo": 7, "ok": false, "error": {"code": "too_far"}}` |
| Event | `{"event": "world.actor_moved", "data": {...}}` |

- `id` is a whole number you choose. Every request gets exactly one reply, in the order sent.
- A frame that cannot be read is answered with `replyTo: 0` and `bad_request`.
- All fields of a request are required, and unknown fields are refused. `data` is `{}` when there is nothing to send.
- Events caused by a request arrive **before** its reply. Events may arrive at any time.
- Ids of characters and gates are strings. Compare them as strings; do not turn them into numbers.
- Ignore events you do not know, so that a newer server does not break an older client.

## Order

```
connected -> session.hello -> session.sign_in -> character.enter -> in the world
                                 character.create (optional)
```

An operation sent in the wrong place gives `wrong_state`. `session.ping` is allowed everywhere.
To choose another character, open a new connection.

## Operations

### session.hello
First message. `old_client` means the page must be reloaded to get a newer client.
`ageRating` is the age rating of the game, such as `16+`. The law wants it visible all the time while the game is on
screen, so keep it in a corner on every screen. Empty means not set: show nothing.

### session.sign_in
Send the password as typed; the server handles it. The reply is the list of characters, which may be empty.

- `bad_credentials`: the name or password is wrong. The server does not say which.
- `account_locked`: banned, or too many wrong passwords. Do not retry on your own.
- `already_online`: the account is playing elsewhere. Ask the player, then send again with `takeOver: true`; the other session ends.
- `server_unavailable`: maintenance.
- `play_time_over`: a player under 18 has used up the play time of today. It starts again at midnight in Vietnam.
- `identity_required`: the account has no verified name, birth date and phone. Those are entered on the account
  pages, not in the game.
- `server_full`: the error also carries `position`, the place in the waiting line, 1 is next. Send the same
  `session.sign_in` again every 10 to 15 seconds on the same connection; without a new try for 45 seconds the place
  is lost. A player who lost the connection within the last five minutes goes to the front.

A connection that has not signed in within 60 seconds is closed. Each `server_full` answer starts the 60 seconds again,
so a player who keeps sending `session.sign_in` as described above is not cut off while waiting.

### character.create
Reply: the new list. `profession` is 1 to 6 and `body` is `male` or `female`; the client gives professions
their names and looks. The name is trimmed and may have up to 32 characters.

- An account may have several characters, up to `limit` in the list. Hide the button when the list is full;
  otherwise the answer is `character_limit`.
- Create only between `session.sign_in` and `character.enter`. A sign-in that was refused, for example with
  `already_online`, does not count: after it, and once in the world, the answer is `wrong_state`.
- `name_taken`, `name_refused` (empty, too long, or not allowed).
- `too_fast`: less than 5 seconds since the last try, failed tries included. Keep the button disabled that long.

### character.enter
Enters the world where the character last was. `world.entered` arrives first, then the reply.
`too_fast` means less than about 2 seconds since the last try.

### world.move
"I am now at this point." Send it while the character walks, not once at the end, and at most
once every 600 ms. 650 ms is a safe interval. Always send the last point when the character stops.

- The 600 ms also run from entering: wait that long after `world.entered`, `world.go_safe` and `battle.finish`
  before the first move.
- Coordinates are whole map units, origin top left, x to the right, y down.
- Speed: up to 400 units per second is accepted, plus 100 units of slack per message. Time beyond
  2 seconds does not add up. Walk at about 300 units per second.
- Refusals: `too_fast` (too soon), `too_far` (off the map or too great a distance), `in_battle`,
  `follows_leader` (in a group, only the leader walks), `defeated` (see `world.go_safe`). After any refusal the character is still
  at the last accepted point: put it back there.
- The server knows no walls. It checks only the map edge and the speed.
- On maps with monsters, walking can start a battle: `battle.started` arrives before the reply of the move. The
  server decides this alone. The client does nothing for it and cannot see it coming.

### world.use_gate
Allowed within 200 units of the gate, otherwise `too_far`. A `world.entered` for the new map arrives
before the reply; throw away everything of the old map. At most once every 1.1 seconds.

### world.go_safe
Takes the character to the safe point of the same map. A defeated character (`hp` 0) can only do this: it comes
back with half its health. Also useful as an "I am stuck" button. An instant `world.actor_moved` for your own
character arrives before the reply. At most once every 1.1 seconds; `in_battle` during a battle.

### chat.say
`scope` is `map` (everyone on the same map) or `world`. Up to 200 characters, not starting with `/`, at most
one message every 1.1 seconds. Your own message comes back as `chat.message`; show it then and not
before, because the server may change or refuse it. World chat is free once every 5 minutes and otherwise uses up an
item. When a message is refused after the check, the reply is still good and a `notice` says why.

### battle.skills
The skills the character can use in battle: number, level, cost, and whom they are for. Ask after entering and after
a new level. `other` means: let the player pick any place.

### battle.act
The order for this round. See [Battle](#battle).

### battle.finish
Send it when the last round has been shown. The reply is what the battle brought. Until then the character counts as
being in battle and cannot walk. `in_battle` means the battle is still running.

### bag.list, bag.use, bag.take_off
All three answer with the whole bag. `id` is this one item; `itemId` is what kind of thing it is. Equipment
and other items are numbered separately, so look a thing up by `kind` and `itemId` together: `equipment` in one
list, the three other kinds in the other.

- `bag.use`: eats or drinks a `consumable`, puts on `equipment`. Only from the place `bag`. At most once every 0.8 seconds.
- `bag.take_off`: puts a `worn` item back in the bag. At most once every 1.1 seconds.
- `usableInBattle`: only these items are accepted by `battle.act`. `healsHp` and `healsMp` say how much they give back;
  both are 0 for everything else.
- `not_usable`: this item cannot be used here, or its use needs a choice this protocol does not offer yet, or the bag is full.
  Equipment gives the same code when the level is too low, the profession does not fit or the item is broken.
- `in_battle`: use potions with `battle.act` instead.
- A level that is too low gives a good reply, an unchanged bag and a `notice`.

### session.ping
Send it every 20 seconds, even while the player is idle. A connection that is silent for 60 seconds is
closed. The reply carries the server's clock in milliseconds.

## Events

| Event | Meaning |
| --- | --- |
| `world.entered` | The whole scene: map, own character, everyone else there. Replaces all you had. |
| `world.actor_joined` | Someone came. If you already have that id, replace it. |
| `world.actor_left` | Someone went. Ignore an unknown id. |
| `world.actor_moved` | Someone is at a new point. Walk them there smoothly; when `instant` is true, place them there at once. It can also name your own character, when a group leader takes it along. Ignore an unknown id. |
| `self.changed` | All own numbers at once: level, experience, health, mana, attack, money. Replaces the old ones. Arrives after entering and after every change, at most a second late. Not during a battle: there the health is in the battle events. |
| `chat.message` | Someone said something. Plain text: show it as text, never as HTML. |
| `battle.started` | A battle begins, or goes on when `resumed` is true. |
| `battle.round` | One round has been fought. |
| `bag.changed` | Something in the bag changed, also when a potion is used in battle: up to a second after the round that shows it. Ask with `bag.list`. After `bag.use` and `bag.take_off` the reply already holds the new bag. |
| `notice` | A short line for the player, in Vietnamese, plain text. Show it as text, never as HTML. |
| `session.ended` | The server closes the connection right after this. |

After `signed_in_elsewhere` and `removed_by_staff` do not reconnect on your own: two devices would
throw each other out for ever. After `server_closing` and after a lost connection, reconnect
with growing pauses (1, 2, 4, 8, up to 30 seconds, with some randomness).

## Battle

A battle is fought in rounds. Both sides stand on numbered places: 0 to 9 for the monsters, 10 to 19 for
players and their pets. `side` says who is with you; `ownPlace` is your own character.

1. `battle.started` lists the fighters. Show the battle scene and the choice of orders.
2. Send one `battle.act`. The pet acts by itself.
3. `battle.round` arrives, usually before the reply. Play its `steps` in order. Then set all fighters to the
   values in `fighters`, which are the truth at the end of the round.
4. If `ended` is false, go back to 2. If it is true, show the `outcome` and send `battle.finish`.

Orders:

| action | Needs | Notes |
| --- | --- | --- |
| `attack` | `target` | |
| `skill` | `target`, `skillId` | Refusals: `not_found` (not learned), `not_enough_mp`. |
| `item` | `itemId` | The `id` of a consumable from the bag. Only potions work; anything else is a wasted turn (`missed`). |
| `defend` | | Halves the damage of this round. |
| `escape` | | Always works, and ends the battle without rewards. |

`target` is a place. If that fighter is already down, the server picks another. Send 0 and `""` for fields that an
order does not need. For a skill on yourself, `target` is your own place.

Steps: `place` acts on `target`, and `targetHp` is the health of the target after the step.

| kind | Meaning |
| --- | --- |
| `attack`, `skill` | A hit for `amount`. Several hits of one action are several steps. `blocked` means the target was defending. A fighter may also strike back. |
| `heal` | Health given back by `amount`. |
| `item` | A potion was used; `amount` is the health it gave. |
| `defend`, `escape` | As in the orders. |
| `effect` | A lasting effect, such as poison, took `amount`. |
| `defeated` | `place` is out. |

With `missed` nothing happened. `target` -1 means there was no one to aim at.

- Monsters come with a `monsterId` and no name. Name and look are in the client's content pack.
- If no order arrives for `turnSeconds` (counted from the last round, and up to 5 seconds late), the server defends for the player once. Then it waits.
- A battle older than 10 minutes is dropped without a word. `battle.act` then gives `not_in_battle`; send `battle.finish` and go back to the map.
- `battle.act` more often than every 0.2 seconds gives `too_fast`.

## Reconnecting

Open a new connection and go through the whole order again. Send `takeOver: true`, because the server may
not have noticed the lost connection yet. The character comes back at its last accepted position. There is no
session token yet, so the client has to hold the password in memory while the page is open. Never store it
on the device.

A battle waits 60 seconds for a player who lost the connection. Within that time, `battle.started` with `resumed`
true arrives after `world.entered`: go straight to the battle scene. After that time the battle counts as lost. If it
had already ended, its rewards are kept, only the summary is not shown again.

## Limits

- 20 messages a second on average, 40 in a burst. More ends the session with `too_many_messages`.
- 100 connections from one address, 1,000 in all; above that the connection is refused with HTTP 503.
- A client that does not read its messages (256 waiting) is disconnected.

## Not here yet

Orders for the pet, groups, players against players, quests, shops, mail, moving things in the bag, items that ask for a
choice, learning skills, spending attribute points. They will be added to this file and to `play.ts` before a
client needs them. The map event has no name, picture or walls: the client keeps those in its own content
pack, by map id.

## Changing the protocol

Change `internal/presentation/play/contract*.go`, run `make protocol`, update this file. A test fails if
`play.ts` is out of date. A change that breaks an existing client raises the protocol number.
