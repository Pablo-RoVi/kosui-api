import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';

/** Cuerpo de error según RFC 9457 (application/problem+json). */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  requestId?: string;
  errors?: unknown;
}

const TITLES: Record<number, string> = {
  400: 'Solicitud inválida',
  401: 'No autenticado',
  403: 'Sin permiso',
  404: 'No encontrado',
  409: 'Conflicto',
  422: 'Datos inválidos',
  429: 'Demasiadas solicitudes',
  500: 'Error interno',
  503: 'Servicio no disponible',
};

export function toProblem(exception: unknown, path: string, requestId?: string): ProblemDetails {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const response = exception.getResponse();
    const body =
      typeof response === 'object' && response !== null ? (response as Record<string, unknown>) : {};
    const message = typeof response === 'string' ? response : body.message;
    return {
      type: 'about:blank',
      title: TITLES[status] ?? (typeof body.error === 'string' ? body.error : 'Error'),
      status,
      ...(typeof message === 'string' ? { detail: message } : {}),
      ...(Array.isArray(message) ? { errors: message } : {}),
      ...(body.errors !== undefined ? { errors: body.errors } : {}),
      instance: path,
      ...(requestId ? { requestId } : {}),
    };
  }
  // Errores no controlados: nunca se filtra el mensaje interno al cliente.
  return {
    type: 'about:blank',
    title: TITLES[500] as string,
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    instance: path,
    ...(requestId ? { requestId } : {}),
  };
}

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemDetails');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();
    const problem = toProblem(exception, request.url, request.id);
    if (problem.status >= 500) this.logger.error(exception);
    void reply.status(problem.status).header('content-type', 'application/problem+json').send(problem);
  }
}
