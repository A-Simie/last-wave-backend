# Deploy the Last Wave backend

This service accepts two private requests from the game’s Colyseus process. It stores hospital room snapshots and can issue relay credentials. The [game deployment guide](https://github.com/A-Simie/last-wave/blob/main/docs/DEPLOYMENT.md) covers browser and room configuration.

## Local PostgreSQL with Compose

From this repository, use Node **22.23.4+**, pnpm, and Docker Compose.

```sh
pnpm install
node scripts/init-env.mjs
docker compose up -d --build
```

The generator creates the private `.env` without printing secret values. Compose starts PostgreSQL, applies the migration, and binds the API locally on port 3001. Check `http://127.0.0.1:3001/health/ready`. Alternatively, start PostgreSQL, set `DATABASE_URL` and `INTERNAL_API_KEY` in `.env`, then run `pnpm build`, `pnpm migrate`, and `pnpm start`.

In the game repository’s server environment, set `WARD_API_URL=http://127.0.0.1:3001` and `WARD_API_KEY` to this service’s `INTERNAL_API_KEY`.

## Render and hosted PostgreSQL

1. Create a Render Blueprint using [render.yaml](render.yaml). It sets the migration/start command, configures `/health/ready`, and generates `INTERNAL_API_KEY`.
2. In the Render dashboard set `DATABASE_URL` to the Supabase **Session pooler** PostgreSQL connection string. Include `sslmode=verify-full` and `sslrootcert=certs/supabase-prod-ca-2021.crt` as query parameters. The [Docker image](Dockerfile) includes that CA. Retain other query values and supply the database password in the secret field.
3. Set `WARD_API_URL` to the service’s HTTPS address and `WARD_API_KEY` to the generated key in Colyseus. Only the game server should call the internal routes. If the host offers a private network, use a private service address.

Keep the internal key, database credentials, and relay shared secret in server configuration. The browser uses the game’s Supabase publishable or anon key. Production site origins and matchmaking belong in the Colyseus environment.

## Configure optional relay

| Setting | Use |
| --- | --- |
| `STUN_URLS` | Comma-separated STUN endpoints |
| `TURN_URLS` and `TURN_SHARED_SECRET` | Relay endpoints and matching coturn secret, configured as a pair |
| `TURN_TTL_SECONDS` | Credential lifetime, default 600 seconds |
| `CHECKPOINT_TTL_HOURS` | Room archive retention, default 168 hours |

The Compose `voice` profile uses coturn host networking on Linux. Set `TURN_EXTERNAL_IP`, `TURN_REALM`, and a generated shared secret of at least 24 characters. Supply both UDP and TCP URLs and run `docker compose --profile voice up -d --build`. Open TCP and UDP 3478 and UDP 49160–49200 on the relay host. TURN over TLS requires its own certificate, key, and listener. [Compose configuration](compose.yaml) · [coturn image reference](https://github.com/coturn/coturn/blob/master/docker/coturn/README.md)

## Verify the target environment

Check `/health/live` and `/health/ready`. Use a dedicated validation room to verify first write, repeat write, conflicting revision, and read. For voice, use two physical clients on different networks. Confirm relay audio, continued evidence exchange with voice disabled, and microphone release after hangup.

[API contracts](API.md) · [Architecture](ARCHITECTURE.md)
