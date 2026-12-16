/**
 * Escribe `openapi.json` sin levantar el servidor ni conectarse a la BD.
 * `kosui-client` genera su cliente TypeScript desde este archivo.
 */
import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { buildOpenApi, createApp } from './platform/http/create-app.js';

process.env.DATABASE_URL ??= 'postgres://openapi:openapi@localhost:5432/openapi';

const app = await createApp({ logger: false });
const document = buildOpenApi(app);
const out = process.argv[2] ?? 'openapi.json';
writeFileSync(out, `${JSON.stringify(document, null, 2)}\n`);
console.log(`OpenAPI escrito en ${out}`);
process.exit(0);
