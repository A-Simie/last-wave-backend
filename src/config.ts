export type ServiceConfig = {
    readonly host: string;
    readonly port: number;
    readonly databaseUrl: string;
    readonly internalApiKey: string;
    readonly stunUrls: readonly string[];
    readonly turnUrls: readonly string[];
    readonly turnSharedSecret: string | null;
    readonly turnTtlSeconds: number;
    readonly checkpointTtlHours: number;
};

export const CONFIG = Symbol('ServiceConfig');

const integer = (name: string, value: string | undefined, fallback: number, min: number, max: number) => {
    if (value === undefined || value === '') return fallback;
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) throw new Error(`${name} must be an integer between ${min} and ${max}.`);
    return parsed;
};

export const readConfig = (env: NodeJS.ProcessEnv): ServiceConfig => {
    const databaseUrl = env.DATABASE_URL;
    if (!databaseUrl) throw new Error('DATABASE_URL is required.');
    const database = new URL(databaseUrl);
    if (!['postgres:', 'postgresql:'].includes(database.protocol)) throw new Error('DATABASE_URL must use PostgreSQL.');
    const internalApiKey = env.INTERNAL_API_KEY;
    if (!internalApiKey || internalApiKey.length < 32 || /replace|change-me/i.test(internalApiKey)) throw new Error('INTERNAL_API_KEY must be a generated secret of at least 32 characters.');
    const urls = (name: string, value: string | undefined, protocols: readonly string[]) => {
        const values = value ? value.split(',').map((v) => v.trim()).filter(Boolean) : [];
        if (values.length > 8 || values.some((url) => !protocols.some((prefix) => url.startsWith(prefix)) || /\s|@/.test(url) || url.length > 512)) throw new Error(`${name} contains invalid ICE URLs.`);
        return values;
    };
    const stunUrls = urls('STUN_URLS', env.STUN_URLS, ['stun:', 'stuns:']);
    const turnUrls = urls('TURN_URLS', env.TURN_URLS, ['turn:', 'turns:']);
    const turnSharedSecret = env.TURN_SHARED_SECRET || null;
    if ((turnUrls.length > 0) !== Boolean(turnSharedSecret)) throw new Error('TURN_URLS and TURN_SHARED_SECRET must be configured together.');
    if (turnSharedSecret && turnSharedSecret.length < 24) throw new Error('TURN_SHARED_SECRET must contain at least 24 characters.');
    return {
        host: env.HOST || '0.0.0.0',
        port: integer('PORT', env.PORT, 3001, 1, 65535),
        databaseUrl,
        internalApiKey,
        stunUrls,
        turnUrls,
        turnSharedSecret,
        turnTtlSeconds: integer('TURN_TTL_SECONDS', env.TURN_TTL_SECONDS, 600, 60, 3600),
        checkpointTtlHours: integer('CHECKPOINT_TTL_HOURS', env.CHECKPOINT_TTL_HOURS, 168, 1, 8760)
    };
};
