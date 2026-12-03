import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHmac } from 'node:crypto';
import { readConfig } from '../src/config';
import { issueIce } from '../src/voice/voice.controller';
import { checkpointInput } from '../src/checkpoints/checkpoint.controller';
const env = { DATABASE_URL: 'postgresql://test:test@localhost/test', INTERNAL_API_KEY: 'a'.repeat(48) };
test('private configuration rejects missing authentication and incomplete relay setup', () => {
    assert.throws(() => readConfig({ DATABASE_URL: env.DATABASE_URL }));
    assert.throws(() => readConfig({ ...env, TURN_URLS: 'turn:relay.example:3478' }));
});
test('TURN credentials expire and use coturn REST HMAC without exposing shared secret', () => {
    const config = readConfig({ ...env, TURN_URLS: 'turn:relay.example:3478', TURN_SHARED_SECRET: 'b'.repeat(48) });
    const result = issueIce(config, { roomId: 'room1', patientId: 'patient1' }, 1000000);
    assert.equal(result.expiresAt, '1970-01-01T00:26:40.000Z');
    assert.equal(result.iceServers[0].credential, createHmac('sha1', config.turnSharedSecret!).update('1600:room1:patient1').digest('base64'));
    assert.equal(JSON.stringify(result).includes(config.turnSharedSecret!), false);
    assert.throws(() => issueIce(config, { roomId: '../bad', patientId: 'x' }));
});
test('checkpoint validation rejects malformed and duplicate identities and hashes key order consistently', () => {
    const snapshot = { version: 1, code: '', participants: [], unlocked: false, escaped: false };
    assert.equal(checkpointInput({ revision: 1, snapshot }).hash, checkpointInput({ revision: 2, snapshot: { escaped: false, unlocked: false, participants: [], code: '', version: 1 } }).hash);
    assert.throws(() => checkpointInput({ revision: 0, snapshot }));
    assert.throws(() => checkpointInput({ revision: 1, snapshot: { ...snapshot, participants: [{ id: 'x' }] } }));
});
