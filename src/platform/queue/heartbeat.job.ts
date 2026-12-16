import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Job, PgBoss } from 'pg-boss';
import { BOSS } from './queue.module.js';

/**
 * Trabajo de ejemplo que valida la cola de punta a punta (ADR 0006):
 * la API (o el propio worker) encola y el worker lo procesa.
 * Los trabajos reales (sincronización de precios, alertas, similitudes) siguen el mismo patrón.
 */
export const HEARTBEAT_QUEUE = 'system.heartbeat';

export interface HeartbeatData {
  sentAt: string;
  source: 'api' | 'worker' | 'test';
}

export interface HeartbeatResult {
  receivedAt: string;
  latencyMs: number;
}

export function handleHeartbeat(data: HeartbeatData, now: Date = new Date()): HeartbeatResult {
  const sent = new Date(data.sentAt);
  if (Number.isNaN(sent.getTime())) {
    throw new Error(`sentAt inválido: ${data.sentAt}`);
  }
  return { receivedAt: now.toISOString(), latencyMs: Math.max(0, now.getTime() - sent.getTime()) };
}

@Injectable()
export class HeartbeatJob {
  private readonly logger = new Logger('HeartbeatJob');

  constructor(@Inject(BOSS) private readonly boss: PgBoss) {}

  async ensureQueue(): Promise<void> {
    await this.boss.createQueue(HEARTBEAT_QUEUE, { retryLimit: 2, expireInSeconds: 60 });
  }

  async enqueue(source: HeartbeatData['source']): Promise<string | null> {
    await this.ensureQueue();
    return this.boss.send(HEARTBEAT_QUEUE, { sentAt: new Date().toISOString(), source });
  }

  async work(): Promise<string> {
    await this.ensureQueue();
    return this.boss.work<HeartbeatData, HeartbeatResult>(HEARTBEAT_QUEUE, (jobs: Job<HeartbeatData>[]) => {
      const results = jobs.map((job) => handleHeartbeat(job.data));
      for (const [i, job] of jobs.entries()) {
        this.logger.log({ jobId: job.id, source: job.data.source, ...results[i] }, 'heartbeat procesado');
      }
      return Promise.resolve(results[0] as HeartbeatResult);
    });
  }
}
