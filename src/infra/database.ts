import { Inject, Injectable, OnApplicationShutdown } from '@nestjs/common';
import { Pool } from 'pg';

import { CONFIG, ServiceConfig } from '../config';

@Injectable()
export class Database implements OnApplicationShutdown {
    readonly pool: Pool;
    constructor(@Inject(CONFIG) config: ServiceConfig) {
        this.pool = new Pool({ connectionString: config.databaseUrl, max: 10, connectionTimeoutMillis: 3000, idleTimeoutMillis: 10000, statement_timeout: 5000 });
        this.pool.on('error', () => console.error('PostgreSQL pool connection failed.'));
    }
    async ready(): Promise<boolean> {
        try {
            const result = await this.pool.query<{ table_name: string | null }>("SELECT to_regclass('public.hospital_checkpoints')::text AS table_name");
            return Boolean(result.rows[0]?.table_name);
        } catch { return false; }
    }
    async onApplicationShutdown() { await this.pool.end(); }
}
