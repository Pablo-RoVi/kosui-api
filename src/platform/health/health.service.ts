import { Inject, Injectable } from '@nestjs/common';
import type { PgBoss } from 'pg-boss';
import pg from 'pg';
import { PG_POOL } from '../database/database.module.js';
import { BOSS } from '../queue/queue.module.js';

export type CheckStatus = 'up' | 'down';

export interface HealthReport {
  status: 'ok' | 'degraded';
  checks: { api: CheckStatus; database: CheckStatus; queue: CheckStatus };
  uptimeSeconds: number;
}

const CHECK_TIMEOUT_MS = 2_000;

async function probe(fn: () => Promise<unknown>): Promise<CheckStatus> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), CHECK_TIMEOUT_MS);
  });
  try {
    await Promise.race([fn(), timeout]);
    return 'up';
  } catch {
    return 'down';
  } finally {
    clearTimeout(timer);
  }
}

@Injectable()
export class HealthService {
  constructor(
    @Inject(PG_POOL) private readonly pool: pg.Pool,
    @Inject(BOSS) private readonly boss: PgBoss,
  ) {}

  async check(): Promise<HealthReport> {
    const [database, queue] = await Promise.all([
      probe(() => this.pool.query('SELECT 1')),
      probe(async () => {
        if (!(await this.boss.isInstalled())) throw new Error('pg-boss no instalado');
      }),
    ]);
    const checks = { api: 'up' as const, database, queue };
    return {
      status: database === 'up' && queue === 'up' ? 'ok' : 'degraded',
      checks,
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}
