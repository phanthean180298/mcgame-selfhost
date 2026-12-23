# Secret rotation

All secrets live in `docker/.env` (mode 600, never committed). `make game setup` generates them, but it wipes an existing database first, so never use it to rotate. Run every `docker compose` command from `docker/`.

| Secret | How to rotate | Effect |
| --- | --- | --- |
| `REDIS_PASSWORD` | New value in `.env`, then `docker compose up -d redis mcgame-server` | Game server restarts, players reconnect |
| `ADMIN_DASHBOARD_SECRET` | New value in `.env`, then `docker compose up -d mcgame-server dashboard` | Same |
| `POSTGRES_PASSWORD` | The game server no longer uses it. No script here does this yet. Change it for every database role that uses it and in `.env` together, then `docker compose up -d` | Every service restarts |
| `GAME_DB_PASSWORD` | Delete the line from `.env`, then `make game up`: it makes a new one and sets it on the `game_server` role | Game server restarts, players reconnect |
| `GAME_IDENTITY_KEY` | **Do not change it.** Stored names, birth dates and phones open only with the old key, and there is no re-encryption tool yet | Every identity unreadable, password reset by phone fails |
| JWT and API keys | Supabase scripts in `docker/utils/`, see `docker/README.md`. Then `docker compose up -d --build` | Everyone signs in again; the dashboard must be rebuilt because it contains the public key |

Generate a value with `openssl rand -hex 32`. Take a backup first. These steps have not been rehearsed yet: rehearse them on a test stack before the first production rotation.
