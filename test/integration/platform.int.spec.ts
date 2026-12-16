import 'reflect-metadata';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import pg from 'pg';
import { PgBoss } from 'pg-boss';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from '../../src/platform/database/migrate.js';
import { createApp } from '../../src/platform/http/create-app.js';
import { HEARTBEAT_QUEUE } from '../../src/platform/queue/heartbeat.job.js';

let container: StartedPostgreSqlContainer;
let url: string;

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:17-alpine').start();
  url = container.getConnectionUri();
});

afterAll(async () => {
  await container?.stop();
});

describe('migraciones', () => {
  it('se aplican sobre una BD vacía y son idempotentes', async () => {
    await runMigrations(url);
    await runMigrations(url);

    const pool = new pg.Pool({ connectionString: url });
    try {
      const ext = await pool.query<{ extname: string }>(
        "SELECT extname FROM pg_extension WHERE extname IN ('pg_trgm', 'unaccent') ORDER BY extname",
      );
      expect(ext.rows.map((r) => r.extname)).toEqual(['pg_trgm', 'unaccent']);
      const res = await pool.query<{ v: string }>("SELECT immutable_unaccent('Perfumería Ōsaka') AS v");
      expect(res.rows[0]?.v).toBe('Perfumeria Osaka');
    } finally {
      await pool.end();
    }
  });
});

describe('API', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.LOG_LEVEL = 'silent';
    app = await createApp({ logger: false });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /health informa API, BD y cola operativas', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok', checks: { api: 'up', database: 'up', queue: 'up' } });
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('propaga un x-request-id válido y responde errores como problem+json', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/no-existe',
      headers: { 'x-request-id': 'prueba-123456' },
    });
    expect(res.statusCode).toBe(404);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.headers['x-request-id']).toBe('prueba-123456');
    expect(res.json()).toMatchObject({ status: 404, title: 'No encontrado', requestId: 'prueba-123456' });
  });

  it('publica el OpenAPI en /docs/openapi.json', async () => {
    const res = await app.inject({ method: 'GET', url: '/docs/openapi.json' });
    expect(res.statusCode).toBe(200);
    expect(res.json<{ paths: Record<string, unknown> }>().paths).toHaveProperty('/health');
  });
});

describe('cola pg-boss', () => {
  it('procesa un trabajo de punta a punta', async () => {
    const boss = new PgBoss({ connectionString: url });
    await boss.start();
    try {
      await boss.createQueue(HEARTBEAT_QUEUE);
      const processed = new Promise<{ source: string }>((resolve) => {
        void boss.work<{ source: string }>(
          HEARTBEAT_QUEUE,
          { pollingIntervalSeconds: 0.5 },
          ([job]) => {
            resolve(job!.data);
            return Promise.resolve();
          },
        );
      });
      const id = await boss.send(HEARTBEAT_QUEUE, { sentAt: new Date().toISOString(), source: 'test' });
      expect(id).toBeTruthy();
      await expect(processed).resolves.toEqual(expect.objectContaining({ source: 'test' }));
    } finally {
      await boss.stop({ graceful: false, close: true });
    }
  });
});
