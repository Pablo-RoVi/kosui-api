import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { toProblem } from './problem-details.filter.js';

describe('toProblem (RFC 9457)', () => {
  it('traduce una HttpException con título en español', () => {
    const problem = toProblem(new NotFoundException('Perfume no existe'), '/v1/perfumes/1', 'req-1');
    expect(problem).toEqual({
      type: 'about:blank',
      title: 'No encontrado',
      status: 404,
      detail: 'Perfume no existe',
      instance: '/v1/perfumes/1',
      requestId: 'req-1',
    });
  });

  it('expone la lista de errores de validación', () => {
    const problem = toProblem(new BadRequestException(['name es obligatorio']), '/v1/x');
    expect(problem.status).toBe(400);
    expect(problem.errors).toEqual(['name es obligatorio']);
  });

  it('oculta el detalle de errores inesperados', () => {
    const problem = toProblem(new Error('password=secreto'), '/v1/x');
    expect(problem.status).toBe(500);
    expect(JSON.stringify(problem)).not.toContain('secreto');
  });
});
