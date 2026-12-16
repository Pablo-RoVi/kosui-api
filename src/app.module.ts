import { Module } from '@nestjs/common';
import { ConfigModule } from './platform/config/config.module.js';
import { DatabaseModule } from './platform/database/database.module.js';
import { HealthModule } from './platform/health/health.module.js';
import { LoggingModule } from './platform/logging/logging.module.js';
import { QueueModule } from './platform/queue/queue.module.js';

/**
 * Módulo raíz de la API. La plataforma (config, logs, BD, cola, health) vive en
 * `src/platform`; los módulos de dominio en `src/modules/<modulo>` y se agregan
 * aquí a medida que cada fase los implementa (ver Docs/03-arquitectura.md §3).
 */
@Module({
  imports: [ConfigModule, LoggingModule, DatabaseModule, QueueModule, HealthModule],
})
export class AppModule {}
