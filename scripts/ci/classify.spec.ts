import { describe, expect, it } from 'vitest';
// @ts-expect-error: script de CI en JavaScript puro, sin tipos.
import { classify } from './classify.mjs';

type Result = { pipeline: string; reason: string };
const run = (
  input: Partial<{ files: string[]; commits: string[]; labels: string[]; changedLines: number }>,
) => (classify as (i: unknown) => Result)({ files: [], commits: [], labels: [], changedLines: 10, ...input });

describe('clasificador de PR', () => {
  it('las etiquetas mandan', () => {
    expect(run({ files: ['README.md'], labels: ['ci:full'] }).pipeline).toBe('full');
    expect(run({ files: ['drizzle/0001.sql'], labels: ['ci:skip-heavy'] }).pipeline).toBe('light');
  });

  it('rutas críticas corren el pipeline completo', () => {
    for (const file of [
      'drizzle/0001_x.sql',
      'src/modules/identity/api/x.ts',
      'src/modules/pricing/domain/price.ts',
      '.github/workflows/ci.yml',
      'Dockerfile',
      'pnpm-lock.yaml',
    ]) {
      expect(run({ files: [file], commits: ['fix: algo'] }).pipeline, file).toBe('full');
    }
  });

  it('commits feat y BREAKING CHANGE corren el completo', () => {
    expect(run({ files: ['src/modules/stores/api/x.ts'], commits: ['feat(stores): listar'] }).pipeline).toBe(
      'full',
    );
    expect(run({ files: ['src/modules/stores/api/x.ts'], commits: ['refactor!: cambio'] }).pipeline).toBe(
      'full',
    );
  });

  it('solo documentación no corre pipelines', () => {
    expect(run({ files: ['README.md', 'Docs/x.md', 'img/a.png'], commits: ['docs: x'] }).pipeline).toBe(
      'none',
    );
  });

  it('fix pequeño corre el ligero', () => {
    expect(run({ files: ['src/modules/stores/api/x.ts'], commits: ['fix(stores): typo'] }).pipeline).toBe(
      'light',
    );
  });
});
