# kosui-api

API de Kousui: monolito modular con NestJS 12 sobre Fastify 5, PostgreSQL 17, Drizzle y pg-boss.
La arquitectura está en `Docs/03-arquitectura.md` y las decisiones en `Docs/adr/`.

## Arranque local (3 comandos)

Necesitas Docker Desktop abierto.

```bash
git clone https://github.com/Pablo-RoVi/kosui-api.git
cd kosui-api
docker compose up -d --build
```

Eso levanta:

| Servicio   | URL                                           | Qué es                                                   |
| ---------- | --------------------------------------------- | -------------------------------------------------------- |
| API        | http://localhost:4000/health                  | Estado de API, BD y cola                                 |
| OpenAPI    | http://localhost:4000/docs                    | Documentación interactiva (`/docs/openapi.json` en JSON) |
| Mailpit    | http://localhost:8025                         | Bandeja de correos de prueba                             |
| PostgreSQL | `postgres://kosui:kosui@localhost:5432/kosui` | Base de datos                                            |
| Worker     | (sin puerto)                                  | Procesa la cola; `docker compose logs -f worker`         |

Las migraciones se aplican solas antes de arrancar la API y el worker (servicio `migrate`).
Para detener todo: `docker compose down` (agrega `-v` para borrar también los datos).

## Desarrollo sin Docker para la API

Requiere Node 26 y pnpm 10. La base de datos sigue en Docker.

```bash
pnpm install
docker compose up -d db mailpit
cp .env.example .env
pnpm db:migrate:dev
pnpm dev          # API con recarga en caliente
pnpm dev:worker   # worker, en otra terminal
```

## Scripts

| Script                         | Qué hace                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------- |
| `pnpm test`                    | Pruebas unitarias (Vitest)                                                       |
| `pnpm test:integration`        | Pruebas de integración con PostgreSQL real (Testcontainers; requiere Docker)     |
| `pnpm typecheck` / `pnpm lint` | TypeScript estricto y ESLint                                                     |
| `pnpm depcruise`               | Reglas entre módulos: solo se importa la API pública (`index.ts`) de otro módulo |
| `pnpm db:generate`             | Genera una migración desde los esquemas de Drizzle                               |
| `pnpm openapi:generate`        | Escribe `openapi.json` sin levantar el servidor (lo usa `kosui-client`)          |

## Estructura

```
src/
  main.ts                 API HTTP
  worker.ts               proceso worker (mismo código, sin HTTP)
  platform/               config, logs (pino + request id), BD, cola, health, errores RFC 9457
  modules/<modulo>/       módulos de dominio; index.ts es su API pública
drizzle/                  migraciones SQL
test/integration/         pruebas con PostgreSQL real
```

## Convenciones

- Código, tablas y columnas en inglés; interfaz, mensajes y documentación en español (ADR 0009).
- Commits con Conventional Commits, validados por commitlint en el hook `commit-msg`.
- Hooks de Husky: `pre-commit` corre ESLint y Prettier sobre lo modificado; `pre-push` corre typecheck y pruebas unitarias.

## CI (GitHub Actions)

Un clasificador (`scripts/ci/classify.mjs`) decide qué pipeline corre en cada PR (Docs/11-git-ci-cd.md §9):

| Pipeline | Cuándo                                                                                                                             | Pasos                                                                                                                  |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Ninguno  | Solo `.md`, `Docs/` o imágenes                                                                                                     | —                                                                                                                      |
| Ligero   | `fix`, `refactor` o cambios menores                                                                                                | typecheck, lint, formato, unit, build                                                                                  |
| Completo | `feat`, `BREAKING CHANGE`, migraciones, dependencias, Docker, workflows, `domain/`, `identity`, `integrations`, etiqueta `ci:full` | ligero + dependency-cruiser, integración con PostgreSQL real, migraciones al día, `pnpm audit`, OpenAPI, imagen Docker |

En `main` siempre corre el completo. El título del PR y los commits se validan con commitlint.
CodeQL corre solo si el repositorio es público (en privados requiere un plan de pago). El release está desactivado
hasta publicar (`vars.RELEASE_ENABLED`).
