/**
 * Reglas de dependencias del monolito modular (Docs/03-arquitectura.md §4).
 * Corre en CI (pipeline completo) y con `pnpm depcruise`.
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'solo-api-publica-de-otro-modulo',
      comment:
        'Un módulo solo usa a otro a través de su index.ts. Prohibido importar api/, application/, domain/ o infrastructure/ de otro módulo.',
      severity: 'error',
      from: { path: '^src/modules/([^/]+)/' },
      to: {
        path: '^src/modules/([^/]+)/.+',
        pathNot: ['^src/modules/$1/', '^src/modules/[^/]+/index\\.ts$'],
      },
    },
    {
      name: 'plataforma-y-raiz-solo-api-publica',
      comment: 'Fuera de src/modules también se entra a un módulo solo por su index.ts.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/modules/' },
      to: { path: '^src/modules/[^/]+/.+', pathNot: '^src/modules/[^/]+/index\\.ts$' },
    },
    {
      name: 'dominio-sin-framework',
      comment: 'domain/ contiene reglas puras: sin NestJS, Drizzle, pg ni Fastify.',
      severity: 'error',
      from: { path: '^src/modules/[^/]+/domain/' },
      to: { path: 'node_modules/(@nestjs|drizzle-orm|pg|pg-boss|fastify)' },
    },
    {
      name: 'modulos-no-dependen-de-la-app',
      comment: 'Los módulos no importan main, worker ni app.module.',
      severity: 'error',
      from: { path: '^src/modules/' },
      to: { path: '^src/(main|worker|app\\.module)\\.ts$' },
    },
    {
      name: 'sin-ciclos',
      comment: 'El grafo de módulos debe ser acíclico.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'sin-codigo-de-test-en-produccion',
      severity: 'error',
      from: { path: '^src/', pathNot: '\\.spec\\.ts$' },
      to: { path: '(\\.spec\\.ts$|^test/)' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.spec\\.ts$' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};
