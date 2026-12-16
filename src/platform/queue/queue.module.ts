import {
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import { PgBoss } from 'pg-boss';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

export const BOSS = Symbol('BOSS');

/**
 * Cola de trabajos en PostgreSQL (ADR 0006). pg-boss crea su propio esquema `pgboss`
 * la primera vez que arranca, así que no necesita migraciones de Drizzle.
 */
@Injectable()
export class QueueLifecycle implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger('Queue');

  constructor(@Inject(BOSS) private readonly boss: PgBoss) {}

  async onModuleInit(): Promise<void> {
    this.boss.on('error', (error: unknown) => this.logger.error(error));
    await this.boss.start();
  }

  async onApplicationShutdown(): Promise<void> {
    await this.boss.stop({ graceful: true, timeout: 10_000 });
  }
}

@Global()
@Module({
  providers: [
    {
      provide: BOSS,
      inject: [ENV],
      useFactory: (env: Env) =>
        new PgBoss({ connectionString: env.DATABASE_URL, application_name: 'kosui-queue' }),
    },
    QueueLifecycle,
  ],
  exports: [BOSS],
})
export class QueueModule {}
