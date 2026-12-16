import 'reflect-metadata';
import { ENV } from './platform/config/config.module.js';
import type { Env } from './platform/config/env.js';
import { loadDotEnvIfPresent } from './platform/config/env.js';
import { createApp } from './platform/http/create-app.js';

loadDotEnvIfPresent();

const app = await createApp();
const env = app.get<Env>(ENV);
await app.listen({ port: env.PORT, host: env.HOST });
