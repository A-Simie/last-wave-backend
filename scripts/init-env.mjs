import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
const password = randomBytes(24).toString('hex');
await writeFile('.env', `HOST=0.0.0.0\nPORT=3001\nPOSTGRES_PASSWORD=${password}\nDATABASE_URL=postgresql://lastwave:${password}@localhost:5432/lastwave\nINTERNAL_API_KEY=${randomBytes(32).toString('hex')}\nSTUN_URLS=\nTURN_URLS=\nTURN_SHARED_SECRET=\nTURN_REALM=\nTURN_EXTERNAL_IP=\nTURN_TTL_SECONDS=600\nCHECKPOINT_TTL_HOURS=168\n`, { flag: 'wx', mode: 0o600 });
console.log('Created private .env. No secrets were printed.');
