# Load test and capacity

Measured 2026-12-23 on this Mac (10 cores, 32 GB; Docker VM 4 CPU / 8 GB). The server container had 2 CPU and 2 GB, like `docker/docker-compose.yml`. The bot ran on the same machine.

## What the numbers cover

Bots play through the browser gateway: they walk, fight monsters, chat and open the bag. Trade, map change by gate, parties and Flash clients over RTMP are not in the mix. 1 in 10 stand in town, the rest are spread over 14 maps. More players on one map costs more: every step is sent to everyone near, so the cost grows with the square of the crowd.

## Results

| Wanted | In the game | p95 | p99 | CPU (of 2) | Memory | Dropped |
| --- | --- | --- | --- | --- | --- | --- |
| before the fixes: 1,000 | 1,000 | 3.5 ms | 8 ms | 0.73 | 269 MB | 0 |
| before: 1,600 | fell apart | | 8.1 s | | | 620 |
| after: 1,000 | 1,000 | 2.7 ms | 10.9 ms | 0.59 | 259 MB | 0 |
| after: 1,600 | 1,600 | 17.4 ms | 35.7 ms | 1.13 | 350 MB | 0 |
| after: 2,200 | 1,804 | | 10 s | 1.77 | | 1,497 |
| limit 1,500: 2,500 | 1,500, rest in line | 33.2 ms | 70.1 ms | 1.20 | 443 MB | 0 |

- About **1,600 players at p99 under 200 ms on 2 CPU cores**. The next limit is the CPU, not the database: about 1 of 50 connections was in use.
- Before the fixes the server did not recover from an overload; sign-ins were never answered.
- About 16 sign-ins per second, because a password check costs 60 ms of CPU on purpose.

## What was slow

1. `player_cache.go` held one lock for everybody while it read a player from Postgres and Redis.
2. Password checks took every processor when many signed in. Now half at most, a wait of 10 s at most (then `too_fast`), and the last right password is remembered in memory for 30 minutes as a keyed digest (`internal/application/auth/password_check.go`).
3. Every step of every player was its own network write, and battles logged at info level. Steps of others are now gathered for up to 50 ms (`internal/presentation/play/gather.go`).

## Player limit

`global_max_players` in `public.server_settings` (dashboard, server page) is **1500**; the rest wait in line. Raise it only after a new measurement on the real machine. 0 removes the limit, and an overload can then stop the server.

## Garbage test

67 argument sets (missing, wrong type, NaN, huge, negative, nested) go to all 640 registered calls: 42,880 calls. The first run found 5 calls that panicked and 17 that failed; the last two runs had none. The server never went down. A refused request is `pkgerrors.Refusal` or one of the known errors, so a fault in the metrics means something broke.

The test proves no crash and no fault. It does not prove that a call with valid-looking numbers is fair; those rules are in [item-slot-rules.md](item-slot-rules.md) and [movement-position.md](movement-position.md).

## Run it

```bash
make loadtest-up
sh docker/loadtest/run.sh -mode create -bots 2500
sh docker/loadtest/run.sh -mode play -bots 500,1000,1600 -for 3m
sh docker/loadtest/run.sh -mode garbage
make loadtest-down
```

The stack (`mcgame-load-*`) is separate from the real one and holds no real players. After `create`, stop `mcgame-load-server`, run `spread.sql` in `mcgame-load-db`, empty Redis, start it again. The bot refuses every address except this machine. For the long run, `watch.sh` writes memory and goroutines every five minutes. `MCGAME_PROFILING=true` opens pprof on the metrics port; it is off in the real stack. The names for the garbage test come from `bin/methods.txt`, made with `rpccoverage -names`.

## Soak of 2026-12-23: stopped early by the owner

500 bots, planned for 12 hours, stopped after about 2 (14:10 to 16:12). 25 samples: 0 faults, memory 183 to about
200 MB without steady growth, goroutines steady near 2,025. The bot's own summary (delays, failed calls) was not written,
because it comes only at the end. The 12-hour check is therefore still open. Ask the owner before any new run.
