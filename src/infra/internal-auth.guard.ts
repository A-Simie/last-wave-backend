import { timingSafeEqual } from 'node:crypto';

import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

import { CONFIG, ServiceConfig } from '../config';

@Injectable()
export class InternalAuthGuard implements CanActivate {
    constructor(@Inject(CONFIG) private readonly config: ServiceConfig) {}

    canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest<Request>();
        const header = request.headers.authorization;
        const provided = Buffer.from(typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '');
        const expected = Buffer.from(this.config.internalApiKey);
        if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) throw new UnauthorizedException('Server authorization required.');
        return true;
    }
}
