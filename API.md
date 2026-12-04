# Internal backend API

The Last Wave Colyseus process calls this API server-to-server. All `/internal/*` routes require `Authorization: Bearer <INTERNAL_API_KEY>`. Use a generated key of at least 32 characters. The service accepts JSON requests up to 64 KiB.

## Health

| Request | Response |
| --- | --- |
| `GET /health/live` | `200` with process status, service name, and version |
| `GET /health/ready` | `200` with readiness status, or `503` if PostgreSQL or the archive schema is unavailable |

Health endpoints do not require the internal key.

## Voice ICE

`POST /internal/voice/ice` accepts `{ "roomId": "...", "patientId": "..." }`. Both identifiers allow 1–64 letters, digits, underscores, or hyphens.

A successful request returns `201` with `{ iceServers, expiresAt, relayConfigured }`. Each ICE entry includes `urls`, with `username` and `credential` when TURN is configured. The default credential lifetime is 600 seconds. A malformed request returns `400`, and missing or invalid authentication returns `401`. Colyseus authorizes membership and handset proximity before calling this endpoint.

## Room snapshots

`POST /internal/ward-checkpoints/:roomId` accepts a positive safe-integer `revision` and a version-1 `snapshot`. A snapshot contains the room code field, the unlock and escape flags, and up to two participants. The code can be empty for a public match. Participant identities and roles are unique. Each position is a finite triple, and transient phone, active, and armed flags are false. The canonical snapshot limit is 60,000 bytes.

| Status | Meaning |
| --- | --- |
| `201` | Stored, returning `{ roomId, revision, stored: true }` |
| `400` | Invalid room ID, revision, or snapshot |
| `401` | Invalid or missing bearer key |
| `409` | Older revision, or same revision with different canonical content |
| `503` | PostgreSQL write unavailable |

`GET /internal/ward-checkpoints/:roomId` returns the latest unexpired snapshot with `roomId`, `revision`, `snapshot`, `updated_at`, and `expires_at`. A missing or expired row returns `404`. Input and authentication errors use `400` and `401`. Database failure returns `503`.

[Architecture](ARCHITECTURE.md) · [Deployment](DEPLOYMENT.md)
