# Browser gateway

Lets the new H5 client play on the same server as the Flash client. Off by default (`play_http.enabled`,
in Docker `GAME_BROWSER_GATEWAY`). Listens on 8082 inside Docker; nginx passes `/play` on the game port to it.
The protocol itself is in [docs/protocol](../protocol/README.md).

**Keep the two worlds apart.** People who write the client read only `docs/protocol`. This file and the code
name the old protocol, so it is not for them. `docs/protocol` describes behaviour in our own words and must
not mention old names.

## How it works

`internal/presentation/play` implements `rtmp.Transport` over a WebSocket. It allocates an ordinary
connection and calls the ordinary dispatcher, so services, saving, bans, limits and the GM kick all apply. Browser
and Flash players see each other.

| New | Old calls |
| --- | --- |
| session.sign_in | onConnectAuth, sendCharList |
| character.create | newChar |
| character.enter | chooseCharactor, sceneLogin, createChars |
| world.move | udcr |
| world.use_gate | sceneChange |

- Callbacks are translated in `translate.go`. One that is not listed there is dropped.
- To add a feature: types in `contract.go`, a case in `session.go`, callbacks in `translate.go`, `make protocol`, the README.

## Worth knowing

- The dispatcher silently drops `udcr` sent within 600 ms and answers as if it had worked. The gateway checks the
  interval itself, otherwise browser and server would disagree on the position.
- `udcr` stores any position, and `sceneChange` accepts any gate from anywhere. The gateway checks map edge,
  speed (400 units a second, my choice, not from the original) and distance to the gate. The Flash path still does not.
- Walls exist only in client assets; the server has none.
- Sign-in uses the MD5 of the password, as the stored hashes are bcrypt(MD5) for the Flash client.
- `X-Real-IP` is trusted because only nginx can reach 8082. Never publish that port.

## Tests

`go test -race ./internal/presentation/play`. Live, with two players through nginx:
`MCGAME_TEST_PLAY_URL=http://127.0.0.1:8888 go test ./internal/presentation/play -run TestLive -v`
