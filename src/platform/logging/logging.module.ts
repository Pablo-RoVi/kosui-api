import type { IncomingMessage } from 'node:http';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

/**
 * Logs JSON con pino. Cada línea de una petición lleva `reqId`, que es el mismo
 * valor que viaja en la cabecera `x-request-id` (lo asigna Fastify en `http/fastify.ts`).
 */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.LOG_LEVEL,
          genReqId: (req: IncomingMessage & { id?: string }) => req.id ?? '',
          customProps: () => ({ service: 'kosui-api' }),
          redact: { paths: ['req.headers.authorization', 'req.headers.cookie'], remove: true },
          autoLogging: {
            ignore: (req: IncomingMessage & { originalUrl?: string }) =>
              (req.originalUrl ?? req.url ?? '').startsWith('/health'),
          },
          ...(env.LOG_PRETTY ? { transport: { target: 'pino-pretty', options: { singleLine: true } } } : {}),
        },
      }),
    }),
  ],
})
export class LoggingModule {}
