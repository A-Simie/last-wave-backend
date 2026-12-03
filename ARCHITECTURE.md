# Backend architecture

A modular NestJS process owns persistent hospital snapshots and temporary ICE credentials. `checkpoints/` validates envelopes and stores revisioned JSON in PostgreSQL. Its atomic upsert accepts newer revisions or equal revision/equal canonical content hash. `voice/` validates room/patient identifiers and generates bounded coturn REST credentials. `infra/` owns PostgreSQL lifecycle and constant-time bearer comparison. `config.ts` validates private environment; `main.ts` limits request bodies and configures shutdown.

The browser connects only to Colyseus for gameplay and signaling, and to TURN for media relay. Colyseus authorizes phone proximity and same-room membership. Nest trusts that authenticated server identity, not browser cookies. TURN receives temporary credentials, never the shared secret. Audio flows peer-to-peer or through TURN; it is not persisted by either application.

Migrations acquire a transaction-scoped advisory lock and create the snapshot table/index idempotently. Readiness probes the database schema. Process liveness does not require a live database; ICE can work while persistence is unavailable. A database outage does not reset live game state. Colyseus snapshot publication is best effort during outages; durable exactly-once progress or process-restart recovery is not claimed. Monitor storage failures and readiness in deployment.

No secrets or full payloads are logged. Expired records require the documented maintenance deletion. PostgreSQL backups, public DNS/TLS, Linux host security and cross-network TURN verification remain deployment responsibilities.
