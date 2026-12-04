# Last Wave backend

**The service behind the haunted ward’s room archive and voice relay.**

[Last Wave](https://github.com/A-Simie/last-wave) pairs two strangers in a five-floor hospital. They trade evidence at physical phones and meet face to face only on the ground floor. This NestJS service gives the Colyseus room two internal capabilities: short-lived voice relay credentials and a revisioned PostgreSQL record of the run.

[Play Last Wave](https://last-wave-ecru.vercel.app/) · [Architecture](ARCHITECTURE.md) · [API contracts](API.md) · [Deployment](DEPLOYMENT.md)

## Where it fits

| Component | Responsibility |
| --- | --- |
| PlayCanvas client | Renders the ward, handles the controls, and opens the in-world voice and text receiver |
| Colyseus room server | Pairs eligible players and validates movement, proximity, clues, stairs, and the shared exit |
| **NestJS backend** | Accepts authorized archive writes and issues time-limited ICE configuration to Colyseus |
| **PostgreSQL** | Stores one revisioned, expiring snapshot per room |
| **coturn** | Relays WebRTC media when deployed and configured |
| Supabase Auth and account checkpoints | Serves player sign-in and episode saves independently of the room archive |

## The two backend contracts

### Private room snapshots

Colyseus publishes the room’s accepted state using a shared internal bearer key. PostgreSQL upserts newer revisions atomically. Retrying the same revision with identical contents is accepted. Older or conflicting revisions return HTTP 409. Expired snapshots are omitted from reads. The archive serves operations. A live match reconnects through the Colyseus room and its two-minute reservation. [Snapshot contract](API.md#room-snapshots)

### Voice credentials that expire

When the room authorizes a handset request, it asks Nest for ICE servers. With TURN configured, the backend derives a time-limited username and HMAC credential for coturn. The shared TURN secret stays on the services that issue and validate credentials. Audio travels through WebRTC, and game text and clues continue through Colyseus. The backend stores room snapshots without chat or media. [ICE contract](API.md#voice-ice)

## Run and verify

Use Node **22.23.4+**, pnpm, and Docker Compose.

```sh
pnpm install
node scripts/init-env.mjs
docker compose up -d --build
```

Compose starts PostgreSQL, applies the archive migration, and runs the API. `GET /health/live` reports process health. `GET /health/ready` verifies database and schema readiness. Set the game server’s `WARD_API_URL` and `WARD_API_KEY` to connect it. [Environment and deployment guide](DEPLOYMENT.md)

```sh
pnpm typecheck
pnpm lint
pnpm build
pnpm test
```

The December 4 checks passed typecheck, lint, compilation, and all four tests. The suite covers configuration, expiring signed TURN credentials, snapshot validation, Nest HTTP authentication, and readiness when PostgreSQL is unavailable. Deployed database concurrency and cross-network TURN require their own environment checks. [Verification details](ARCHITECTURE.md#verification)
