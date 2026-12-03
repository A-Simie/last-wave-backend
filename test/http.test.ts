import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/module';
test('real Nest HTTP protects ICE and reports database-down readiness honestly', async () => {
    process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';
    process.env.INTERNAL_API_KEY = 'c'.repeat(48);
    process.env.TURN_URLS = 'turn:relay.example:3478';
    process.env.TURN_SHARED_SECRET = 'd'.repeat(48);
    const app = await NestFactory.create(AppModule, { logger: false });
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    try {
        assert.equal((await fetch(base + '/health/live')).status, 200);
        assert.equal((await fetch(base + '/health/ready')).status, 503);
        const body = JSON.stringify({ roomId: 'room1', patientId: 'patient1' });
        assert.equal((await fetch(base + '/internal/voice/ice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).status, 401);
        const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.INTERNAL_API_KEY };
        const response = await fetch(base + '/internal/voice/ice', { method: 'POST', headers, body });
        assert.equal(response.status, 201);
        const result = await response.json() as { relayConfigured: boolean; iceServers: unknown[] };
        assert.equal(result.relayConfigured, true);
        assert.equal(result.iceServers.length, 1);
        assert.equal((await fetch(base + '/internal/voice/ice', { method: 'POST', headers, body: '{}' })).status, 400);
        assert.equal((await fetch(base + '/internal/ward-checkpoints/room1', { method: 'POST', headers, body: '{}' })).status, 400);
    } finally { await app.close(); }
});
