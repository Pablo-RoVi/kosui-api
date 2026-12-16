import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

describe('loadEnv', () => {
  it('aplica valores por defecto', () => {
    const env = loadEnv({ DATABASE_URL: 'postgres://u:p@localhost:5432/db' });
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.LOG_PRETTY).toBe(false);
  });

  it('convierte tipos', () => {
    const env = loadEnv({ DATABASE_URL: 'postgresql://localhost/db', PORT: '8080', LOG_PRETTY: 'true' });
    expect(env.PORT).toBe(8080);
    expect(env.LOG_PRETTY).toBe(true);
  });

  it('rechaza una DATABASE_URL que no es de PostgreSQL con un mensaje claro', () => {
    expect(() => loadEnv({ DATABASE_URL: 'mysql://localhost/db' })).toThrow(/DATABASE_URL/);
  });

  it('exige DATABASE_URL', () => {
    expect(() => loadEnv({})).toThrow(/Variables de entorno inválidas/);
  });
});
