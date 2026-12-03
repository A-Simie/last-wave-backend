import 'reflect-metadata';
import { Pool } from 'pg';
import { readConfig } from './config';
async function migrate() {
    const pool = new Pool({ connectionString: readConfig(process.env).databaseUrl, connectionTimeoutMillis: 5000 });
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(43176012)');
        await client.query(`CREATE TABLE IF NOT EXISTS hospital_checkpoints (
            room_id varchar(64) PRIMARY KEY, revision bigint NOT NULL CHECK(revision>0), snapshot jsonb NOT NULL,
            content_hash char(64) NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL
        )`);
        await client.query('CREATE INDEX IF NOT EXISTS hospital_checkpoints_expiry ON hospital_checkpoints(expires_at)');
        await client.query('ALTER TABLE hospital_checkpoints ENABLE ROW LEVEL SECURITY');
        await client.query('REVOKE ALL PRIVILEGES ON TABLE hospital_checkpoints FROM PUBLIC');
        await client.query(`DO $$
            DECLARE data_api_roles text;
            BEGIN
                SELECT string_agg(quote_ident(rolname), ', ') INTO data_api_roles
                FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role');
                IF data_api_roles IS NOT NULL THEN
                    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE hospital_checkpoints FROM ' || data_api_roles;
                END IF;
            END $$`);
        await client.query('COMMIT');
    } catch(error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); await pool.end(); }
}
void migrate().catch(() => { console.error('Migration failed. Check PostgreSQL availability and private configuration.'); process.exitCode = 1; });
