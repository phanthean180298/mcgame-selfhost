# Browser protocol, version 1

What a browser client needs to know to talk to the game server. It is complete for the first slice:
connect, sign in, list, create and choose a character, enter a map, walk, pass a gate, see others.

- Types: [`play.ts`](play.ts). Generated from the server, never edited by hand. Copy or import it.
- This file: order, behaviour and limits.

**If you write the client:** use only this folder. Do not open `docs/client`, `docs/memory`,
`docs/research`, or the Go handlers. If something is missing here, ask for it to be added here.

## Running a server to test against

`make game up` starts everything. The endpoint is `ws://127.0.0.1:8888/play`. It must be switched on in
`docker/.env`: `GAME_BROWSER_GATEWAY=true`, and pages served from another address need
`GAME_BROWSER_ORIGINS=localhost:5173` (comma separated, no scheme). Local test accounts are in
`supabase/seeds/dev/accounts.sql`: `admin1` and `admin2`, password `123456`. They do not exist in production.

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

### session.sign_in
Send the password as typed; the server handles it. The reply is the list of characters, which may be empty.

- `bad_credentials`: the name or password is wrong. The server does not say which.
- `account_locked`: banned, or too many wrong passwords. Do not retry on your own.
- `already_online`: the account is playing elsewhere. Ask the player, then send again with `takeOver: true`; the other session ends.
- `server_unavailable`: maintenance or full.

A connection that has not signed in within 60 seconds is closed.

### character.create
Reply: the new list. `profession` is 1 to 6 and `body` is `male` or `female`; the client gives professions
their names and looks. The name is trimmed and may have up to 32 characters.

- `name_taken`, `name_refused` (empty, too long, or not allowed).
- `too_fast`: less than 5 seconds since the last try, failed tries included. Keep the button disabled that long.

### character.enter
Enters the world where the character last was. `world.entered` arrives first, then the reply.
`too_fast` means less than about 2 seconds since the last try.

### world.move
"I am now at this point." Send it while the character walks, not once at the end, and at most
once every 600 ms. 650 ms is a safe interval. Always send the last point when the character stops.

- Coordinates are whole map units, origin top left, x to the right, y down.
- Speed: up to 400 units per second is accepted, plus 100 units of slack per message. Time beyond
  2 seconds does not add up. Walk at about 300 units per second.
- Refusals: `too_fast` (too soon), `too_far` (off the map or too great a distance), `in_battle`,
  `follows_leader` (in a group, only the leader walks). After any refusal the character is still
  at the last accepted point: put it back there.
- The server knows no walls. It checks only the map edge and the speed.

### world.use_gate
Allowed within 200 units of the gate, otherwise `too_far`. A `world.entered` for the new map arrives
before the reply; throw away everything of the old map. At most once every 1.1 seconds.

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
| `notice` | A short line for the player, in Vietnamese, plain text. Show it as text, never as HTML. |
| `session.ended` | The server closes the connection right after this. |

After `signed_in_elsewhere` and `removed_by_staff` do not reconnect on your own: two devices would
throw each other out for ever. After `server_closing` and after a lost connection, reconnect
with growing pauses (1, 2, 4, 8, up to 30 seconds, with some randomness).

## Reconnecting

Open a new connection and go through the whole order again. Send `takeOver: true`, because the server may
not have noticed the lost connection yet. The character comes back at its last accepted position. There is no
session token yet, so the client has to hold the password in memory while the page is open. Never store it
on the device.

## Limits

- 20 messages a second on average, 40 in a burst. More ends the session with `too_many_messages`.
- 20 connections from one address, 1,000 in all; above that the connection is refused with HTTP 503.
- A client that does not read its messages (256 waiting) is disconnected.

## Not here yet

Chat, monsters and battle, loot, the bag, coming back into a running battle, pets, groups. They will be added
to this file and to `play.ts` before a client needs them. The map event has no name, picture or walls:
the client keeps those in its own content pack, by map id.

## Changing the protocol

Change `internal/presentation/play/contract.go`, run `make protocol`, update this file. A test fails if
`play.ts` is out of date. A change that breaks an existing client raises the protocol number.
