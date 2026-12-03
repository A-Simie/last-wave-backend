import { createHash } from 'node:crypto';
import { BadRequestException, Body, ConflictException, Controller, Get, Inject, NotFoundException, Param, Post, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { CONFIG, ServiceConfig } from '../config';
import { Database } from '../infra/database';
import { InternalAuthGuard } from '../infra/internal-auth.guard';
const roomIdentity = (room: string) => { if (!/^[A-Za-z0-9_-]{1,64}$/.test(room)) throw new BadRequestException('Invalid room identity.'); return room; };
const canonical = (v: unknown): string => {
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical((v as Record<string, unknown>)[k])).join(',') + '}';
    return JSON.stringify(v);
};
export const checkpointInput = (body: unknown) => {
    const value = body as { revision?: unknown; snapshot?: Record<string, unknown> } | null;
    const s = value?.snapshot;
    if (!value || !Number.isSafeInteger(value.revision) || Number(value.revision) < 1 || !s || s.version !== 1 || typeof s.code !== 'string' || !/^[A-Za-z0-9_-]{0,12}$/.test(s.code) || typeof s.unlocked !== 'boolean' || typeof s.escaped !== 'boolean' || !Array.isArray(s.participants) || s.participants.length > 2) throw new BadRequestException('Invalid checkpoint envelope.');
    const ids = new Set(), roles = new Set();
    for (const entry of s.participants) {
        const p = entry as Record<string, unknown> | null;
        if (!p || typeof p.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(p.id) || !['017', '018'].includes(String(p.role)) || ids.has(p.id) || roles.has(p.role) || !Array.isArray(p.position) || p.position.length !== 3 || !p.position.every(v => typeof v === 'number' && Number.isFinite(v)) || p.phone !== false || p.active !== false || p.armed !== false) throw new BadRequestException('Invalid checkpoint participant.');
        ids.add(p.id); roles.add(p.role);
    }
    const serialized = canonical(s);
    if (Buffer.byteLength(serialized) > 60000) throw new BadRequestException('Checkpoint too large.');
    return { revision: Number(value.revision), snapshot: s, hash: createHash('sha256').update(serialized).digest('hex') };
};
@Controller('internal/ward-checkpoints')
@UseGuards(InternalAuthGuard)
export class CheckpointController {
    constructor(private readonly db: Database, @Inject(CONFIG) private readonly config: ServiceConfig) {}
    @Post(':roomId') async save(@Param('roomId') room: string, @Body() body: unknown) {
        roomIdentity(room);
        const value = checkpointInput(body);
        try {
            const result = await this.db.pool.query<{ revision: string }>(`INSERT INTO hospital_checkpoints(room_id,revision,snapshot,content_hash,expires_at)
                VALUES($1,$2,$3::jsonb,$4,now()+$5 * interval '1 hour')
                ON CONFLICT(room_id) DO UPDATE SET revision=EXCLUDED.revision,snapshot=EXCLUDED.snapshot,content_hash=EXCLUDED.content_hash,updated_at=now(),expires_at=EXCLUDED.expires_at
                WHERE hospital_checkpoints.revision < EXCLUDED.revision OR (hospital_checkpoints.revision=EXCLUDED.revision AND hospital_checkpoints.content_hash=EXCLUDED.content_hash)
                RETURNING revision`, [room, value.revision, JSON.stringify(value.snapshot), value.hash, this.config.checkpointTtlHours]);
            if (!result.rowCount) throw new ConflictException('Stale or conflicting checkpoint revision.');
            return { roomId: room, revision: Number(result.rows[0].revision), stored: true };
        } catch (error) { if (error instanceof ConflictException) throw error; throw new ServiceUnavailableException('Checkpoint storage unavailable.'); }
    }
    @Get(':roomId') async read(@Param('roomId') room: string) {
        roomIdentity(room);
        try {
            const result = await this.db.pool.query('SELECT revision,snapshot,updated_at,expires_at FROM hospital_checkpoints WHERE room_id=$1 AND expires_at>now()', [room]);
            if (!result.rowCount) throw new NotFoundException('Checkpoint not found.');
            return { roomId: room, ...result.rows[0], revision: Number(result.rows[0].revision) };
        } catch (error) { if (error instanceof NotFoundException) throw error; throw new ServiceUnavailableException('Checkpoint storage unavailable.'); }
    }
}
