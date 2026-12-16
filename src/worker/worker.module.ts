import { Module } from '@nestjs/common';
import { ConfigModule } from '../platform/config/config.module.js';
import { DatabaseModule } from '../platform/database/database.module.js';
import { LoggingModule } from '../platform/logging/logging.module.js';
import { HeartbeatJob } from '../platform/queue/heartbeat.job.js';
import { QueueModule } from '../platform/queue/queue.module.js';

/**
 * Proceso worker: mismo código que la API, sin servidor HTTP (Docs/03-arquitectura.md §1).
 * Registra los manejadores de la cola. En F2 solo existe el trabajo de ejemplo.
 */
@Module({
  imports: [ConfigModule, LoggingModule, DatabaseModule, QueueModule],
  providers: [HeartbeatJob],
})
export class WorkerModule {}
