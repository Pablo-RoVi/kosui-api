import type { IncomingMessage } from 'node:http';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from '../../app.module.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { ProblemDetailsFilter } from './problem-details.filter.js';

const REQUEST_ID = /^[\w.-]{8,128}$/;

/** Rutas sin el prefijo de versión. */
export const UNVERSIONED_ROUTES = ['health'];

export function buildOpenApi(app: NestFastifyApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Kousui API')
    .setDescription('API del catálogo de perfumes, precios y colecciones de Kousui.')
    .setVersion('0.1.0')
    .build();
  return SwaggerModule.createDocument(app, config);
}

export async function createApp(options: { logger?: boolean } = {}): Promise<NestFastifyApplication> {
  const adapter = new FastifyAdapter({
    // Reutiliza el x-request-id entrante si es válido; si no, genera uno nuevo.
    genReqId: (req: IncomingMessage) => {
      const incoming = req.headers['x-request-id'];
      return typeof incoming === 'string' && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    },
    trustProxy: true,
  });
  adapter.getInstance().addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    bufferLogs: true,
    logger: options.logger === false ? false : undefined,
  });
  if (options.logger !== false) app.useLogger(app.get(Logger));

  const env = app.get<Env>(ENV);
  app.setGlobalPrefix('v1', { exclude: UNVERSIONED_ROUTES });
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.enableCors({ origin: env.CLIENT_ORIGIN, credentials: true });
  app.enableShutdownHooks();

  SwaggerModule.setup('docs', app, buildOpenApi(app), { jsonDocumentUrl: 'docs/openapi.json' });
  return app;
}
