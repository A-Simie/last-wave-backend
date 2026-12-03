import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';

import { Database } from './infra/database';

@Controller('health')
export class HealthController {
    constructor(private readonly database: Database) {}
    @Get('live') live() { return { status: 'ok', service: 'last-wave-backend', version: '1.0.0' }; }
    @Get('ready') async ready() {
        if (!await this.database.ready()) throw new ServiceUnavailableException('PostgreSQL or hospital schema is unavailable.');
        return { status: 'ready' };
    }
}
