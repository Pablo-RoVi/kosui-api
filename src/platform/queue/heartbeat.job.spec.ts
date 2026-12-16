import { describe, expect, it } from 'vitest';
import { handleHeartbeat } from './heartbeat.job.js';

describe('handleHeartbeat', () => {
  it('calcula la latencia entre envío y recepción', () => {
    const now = new Date('2026-12-16T12:00:01.500Z');
    const result = handleHeartbeat({ sentAt: '2026-12-16T12:00:00.000Z', source: 'test' }, now);
    expect(result).toEqual({ receivedAt: '2026-12-16T12:00:01.500Z', latencyMs: 1500 });
  });

  it('nunca devuelve latencia negativa si los relojes difieren', () => {
    const now = new Date('2026-12-16T12:00:00.000Z');
    expect(handleHeartbeat({ sentAt: '2026-12-16T12:00:05.000Z', source: 'test' }, now).latencyMs).toBe(0);
  });

  it('rechaza una fecha inválida para que pg-boss reintente', () => {
    expect(() => handleHeartbeat({ sentAt: 'ayer', source: 'test' })).toThrow(/sentAt inválido/);
  });
});
