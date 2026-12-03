import { Module } from '@nestjs/common';
import { CONFIG, readConfig } from './config';
import { Database } from './infra/database';
import { InternalAuthGuard } from './infra/internal-auth.guard';
import { HealthController } from './health.controller';
import { VoiceController } from './voice/voice.controller';
import { CheckpointController } from './checkpoints/checkpoint.controller';
@Module({ providers: [{ provide: CONFIG, useFactory: () => readConfig(process.env) }, Database, InternalAuthGuard], controllers: [HealthController, VoiceController, CheckpointController] })
export class AppModule {}
