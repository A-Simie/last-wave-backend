# Backend API

All `/internal/*` endpoints require `Authorization: Bearer <INTERNAL_API_KEY>`, a server secret of at least32 characters. Colyseus validates live membership, room ownership and phone proximity before forwarding an ICE request. No internal routes should be directly exposed to the public internet.

- GET `/health/live`: process metadata200.
- GET `/health/ready`:200 ready or503 when database/schema unavailable.
- POST `/internal/voice/ice`: JSON `{roomId,patientId}` (1-64 alphanumeric, underscore or hyphen). Returns `{iceServers:[{urls,username?,credential?}],expiresAt,relayConfigured}`. Credentials use coturn REST HMAC-SHA1 and bounded expiry. No TURN shared secret returned.
- POST `/internal/ward-checkpoints/:roomId`: JSON `{revision,snapshot}`; positive integer revision, version1 snapshot with code, maximum2 unique participants, finite position triples, disabled transient phone/active/armed flags, unlocked/escaped booleans; maximum64KB HTTP body. Returns `{roomId,revision,stored:true}`.409 for older/conflicting revision;503 storage unavailable;400 invalid input.
- GET `/internal/ward-checkpoints/:roomId`: latest unexpired `{roomId,revision,snapshot,updated_at,expires_at}`;404 absent/expired;503 storage unavailable.

No public identity, chat archive, voice recording or automatic live-room recovery endpoint exists. Default Nest response for successful POST is201. Authentication failure is401.
