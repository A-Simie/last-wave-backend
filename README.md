# Last Wave backend

NestJS service for hospital checkpoint snapshots and short-lived voice relay credentials. Colyseus in the Last Wave game repository remains authoritative for live gameplay and signaling. No account system or audio recording is included.

## Local setup

Use Node 22.23.4+, pnpm and Docker with Compose. From this folder:

```sh
pnpm install
node scripts/init-env.mjs
docker compose up -d --build
```

The env generator exclusively creates `.env` and prints no secrets. Compose starts PostgreSQL, runs the idempotent migration and starts the API on localhost:3001. Alternatively start `docker compose up -d postgres`, then `pnpm build`, `pnpm migrate`, `pnpm start`. `pnpm dev` watches TypeScript compilation; run the compiled service separately.

To use a hosted Supabase database for local development, set `DATABASE_URL` in `.env` as described under [Render Free playtest](#render-free-playtest). Run `pnpm build`, `pnpm migrate`, and `pnpm start` from the repository root. Check `http://127.0.0.1:3001/health/ready`.

In the GAME repository's private `.env`, set `WARD_API_URL=http://127.0.0.1:3001` and copy this backend's `INTERNAL_API_KEY` to `WARD_API_KEY`. Then run `pnpm server` and `pnpm dev` there. Never set a VITE-prefixed variable for any API or TURN secret. Keep API port 3001 private; it is called only by Colyseus.

Checks: `pnpm typecheck`, `pnpm lint`, `pnpm test`. Health `/health/live` checks the process; `/health/ready` returns 503 until PostgreSQL and the migration are available. Voice credentials can be issued while the database is down.

## Render Free playtest

Create a Blueprint from this repository in Render. Enter the Supabase **Session pooler** URL as `DATABASE_URL` and include the database password. Add `?sslmode=verify-full&sslrootcert=certs/supabase-prod-ca-2021.crt` to the URL. If it already has query parameters, add these two with `&` and replace any existing `sslmode` value. The Docker image includes the public Supabase CA certificate. The Blueprint generates `INTERNAL_API_KEY`, runs the migration before startup, and checks `/health/ready`.

Set `WARD_API_URL` to the backend's Render HTTPS URL and `WARD_API_KEY` to the generated key in the Colyseus service. Render Free exposes the API over public HTTPS. The checkpoint and ICE routes require the bearer key, and the ward checkpoint table is reserved for the database owner used by NestJS.

## Public deployment

Use a Linux host supporting Docker and UDP, a public IP, and DNS names you control. Serve the game over HTTPS and Colyseus over WSS through a TLS reverse proxy; set the exact game origin as Colyseus `ALLOWED_ORIGIN`, and build the frontend with `VITE_MULTIPLAYER_URL=wss://your-game-server`. Nest and PostgreSQL should be reachable only from your private service network. Configure the game server to use Nest's private address and shared API key.

For TURN on a Linux host, set `.env` `TURN_EXTERNAL_IP` to that host's public IP, `TURN_REALM` to its DNS name, `TURN_SHARED_SECRET` to a newly generated random secret (at least 24 characters), and `TURN_URLS=turn:YOUR_RELAY_HOST:3478?transport=udp,turn:YOUR_RELAY_HOST:3478?transport=tcp`. The same secret is read by Nest and coturn. Then `docker compose --profile voice up -d --build`. Allow inbound TCP/UDP3478 and UDP49160-49200. The bundled coturn profile uses host networking on Linux; it is not a Windows Docker Desktop WAN verification setup. Do not publish the shared secret or store it in frontend environment variables.

This baseline supports UDP/TCP TURN. For restrictive networks that require TURN over TLS on 443, deploy coturn with a valid certificate/key and a dedicated public IP/port, add `turns:YOUR_RELAY_HOST:443?transport=tcp` to TURN_URLS, and configure its TLS listener; the bundled `--no-tls` profile must be replaced. HTTPS/WSS alone does not make a non-TLS TURN endpoint support TLS. Certificate issuance, DNS, provider resources and firewall changes are operator tasks; no public services have been provisioned by this implementation.

Test two real browsers on different networks before the demo. Confirm voice connects using relay candidates, text and evidence remain usable with microphone denied, and hanging up stops microphone capture. Temporary credentials last ten minutes by default; no voice/audio/chat content is stored.

## Persistence limits

Snapshots are revisioned, idempotent for the same canonical payload, and conflicting/stale writes return409. Database writes use one atomic upsert. Expired snapshots are hidden on reads. Schedule `DELETE FROM hospital_checkpoints WHERE expires_at < now()` with your database maintenance job to physically remove expired rows. Back up the database using the host's normal process.

Live Colyseus rooms remain in memory and reconnect for120 seconds. Stored snapshots are available to private operations but are not automatically rehydrated into a new live room after process restart. Do not promise restart recovery. Do not run multiple Colyseus replicas without shared matchmaking/presence configuration.

See API.md and ARCHITECTURE.md. Keep `.env` untracked and rotate the internal key and TURN shared secret together with their consumers when necessary.

Container reference: [official coturn image documentation](https://github.com/coturn/coturn/blob/master/docker/coturn/README.md). The relay image is pinned; review upstream releases before deployment.

Verification on 2026-11-29: typecheck/lint/build and four tests passed, including real Nest HTTP authentication, ICE issuance and database-down readiness503. Docker CLI is installed but its Linux engine is stopped, so image build, live PostgreSQL migration/revision concurrency and WAN TURN remain unverified.
