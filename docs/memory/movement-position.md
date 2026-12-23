# Movement & Position

Position update RPC: `udcp(posX, posY, centerX, centerY, dir, moveInfo)`. Speed validation: `distance * 1000 / elapsedTime` compared against `serverSpeedThreshold` (~300 units/sec).

## What the server checks (2026-12-23)

- `udcr` and `udcp` both report where the player stands now, at the start and at the end of a walk. The server compares the step with the saved position: 400 units per second since the last report plus a reserve of 200 (`internal/infrastructure/rtmp/walk.go`). A step that is too far is ignored and logged as `Step refused`; the saved position stays, so a normal player recovers with the next report.
- `sceneChange` works only for a gate on the current map within 250 units (plus walking time) and not during a battle.
- `toMovable` takes no arguments, as the client sends it, and goes to the safe point of the current map.
