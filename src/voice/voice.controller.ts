import { createHmac } from 'node:crypto';
import { BadRequestException, Body, Controller, Inject, Post, UseGuards } from '@nestjs/common';
import { CONFIG, ServiceConfig } from '../config';
import { InternalAuthGuard } from '../infra/internal-auth.guard';
export const voiceIdentity = (value: unknown): { roomId: string; patientId: string } => {
    const input = value as Record<string, unknown> | null;
    if (!input || ![input.roomId, input.patientId].every(v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v))) throw new BadRequestException('Invalid room or patient identity.');
    return { roomId: input.roomId as string, patientId: input.patientId as string };
};
export const issueIce = (config: ServiceConfig, input: unknown, now = Date.now()) => {
    const { roomId, patientId } = voiceIdentity(input);
    const iceServers: { urls: string[]; username?: string; credential?: string }[] = [];
    if (config.stunUrls.length) iceServers.push({ urls: [...config.stunUrls] });
    const expires = Math.floor(now / 1000) + config.turnTtlSeconds;
    if (config.turnSharedSecret) {
        const username = `${expires}:${roomId}:${patientId}`;
        iceServers.push({ urls: [...config.turnUrls], username, credential: createHmac('sha1', config.turnSharedSecret).update(username).digest('base64') });
    }
    return { iceServers, expiresAt: config.turnSharedSecret ? new Date(expires * 1000).toISOString() : null, relayConfigured: Boolean(config.turnSharedSecret) };
};
@Controller('internal/voice')
@UseGuards(InternalAuthGuard)
export class VoiceController {
    constructor(@Inject(CONFIG) private readonly config: ServiceConfig) {}
    @Post('ice') ice(@Body() body: unknown) { return issueIce(this.config, body); }
}
