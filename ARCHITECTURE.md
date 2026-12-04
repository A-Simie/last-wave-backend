# Backend architecture

The NestJS service sits behind Colyseus. The game server sends authorized ICE requests and room snapshots here. Client identity and player-owned episode saves use Supabase in the game repository. Live room authority and the reconnect reservation stay with Colyseus.

| Owner | Responsibility |
| --- | --- |
| [Application and config](src/main.ts) | Starts Nest, bounds JSON size, and installs shutdown hooks. [Config](src/config.ts) validates required environment values |
| [Internal bearer guard](src/infra/internal-auth.guard.ts) | Protects internal routes with the server-to-server key |
| [ICE controller](src/voice/voice.controller.ts) | Validates IDs and issues expiring coturn REST HMAC credentials |
| [Checkpoint controller](src/checkpoints/checkpoint.controller.ts) | Validates snapshot envelopes and handles atomic revision-aware upserts and reads |
| [Database](src/infra/database.ts) and [migration](src/migrate.ts) | PostgreSQL pool, readiness, and the archive table and expiry index |
| [Health controller](src/health.controller.ts) | Reports process health and database readiness separately |

## Room snapshot lifecycle

Colyseus publishes a versioned snapshot after accepted progression. Nest canonicalizes the payload and hashes it, then uses one PostgreSQL upsert to compare revisions. A newer revision replaces the prior row. An identical retry at the same revision is accepted and refreshes its expiration. An older or conflicting revision returns `409`. The configured retention defaults to seven days. Reads exclude expired rows and operators manage physical row cleanup.

Live hospital state has a separate lifecycle. The room and its two-minute reconnect reservation are in the Colyseus process. Archived rows can be read by an internal caller. Starting a new room starts a new run.

## Voice authorization

Colyseus checks that the caller belongs to the active pair and can use its receiver. An authorized ICE request supplies the room and patient identifiers. Nest returns configured STUN URLs and, when TURN is enabled, derives expiring credentials from the private shared secret. coturn validates the credentials and relays WebRTC packets when required. The rooms handle text, evidence, and signaling. The backend never records audio or chat.

## Verification

On December 4, 2026, TypeScript, ESLint, compilation, and all four compiled Node tests passed. The HTTP test uses a real Nest listener and covers unauthorized and authorized ICE requests and a database-down `503`. The local tests use configuration and protocol fixtures for the TURN credential and checkpoint contracts.

The next environment check is to run the migration against the target PostgreSQL database, verify a newer write and conflicting retry, and exercise voice with two physical clients on different networks. [Deployment and health checks](DEPLOYMENT.md)
