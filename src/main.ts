import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { json } from 'express';
import { AppModule } from './module';
import { readConfig } from './config';
async function main() {
    const config = readConfig(process.env);
    const app = await NestFactory.create(AppModule, { bodyParser: false });
    app.use(json({ limit: '64kb' }));
    app.enableShutdownHooks();
    await app.listen(config.port, config.host);
}
void main().catch(() => { console.error('Backend startup failed. Check private environment configuration.'); process.exitCode = 1; });
