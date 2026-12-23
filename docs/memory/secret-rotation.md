# Secret rotation

All secrets live in `docker/.env` (mode 600, never committed). `make game setup` generates them, but it wipes an existing database first, so never use it to rotate. Run every `docker compose` command from `docker/`.

| Secret | How to rotate | Effect |
| --- | --- | --- |
| `REDIS_PASSWORD` | New value in `.env`, then `docker compose up -d redis mcgame-server` | Game server restarts, players reconnect |
| `ADMIN_DASHBOARD_SECRET` | New value in `.env`, then `docker compose up -d mcgame-server dashboard` | Same |
| `POSTGRES_PASSWORD` | No script here does this yet. Change it for every database role that uses it and in `.env` together, then `docker compose up -d` | Every service restarts |
| JWT and API keys | Supabase scripts in `docker/utils/`, see `docker/README.md`. Then `docker compose up -d --build` | Everyone signs in again; the dashboard must be rebuilt because it contains the public key |

Generate a value with `openssl rand -hex 32`. Take a backup first. These steps have not been rehearsed yet: rehearse them on a test stack before the first production rotation.
