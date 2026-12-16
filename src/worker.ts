import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { HeartbeatJob } from './platform/queue/heartbeat.job.js';
import { WorkerModule } from './worker/worker.module.js';
import { loadDotEnvIfPresent } from './platform/config/env.js';

loadDotEnvIfPresent();

const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
app.useLogger(app.get(Logger));
app.enableShutdownHooks();

const heartbeat = app.get(HeartbeatJob);
await heartbeat.work();
// Un latido al arrancar deja en los logs la prueba de que la cola funciona.
await heartbeat.enqueue('worker');
app.get(Logger).log('Worker listo', 'Worker');
