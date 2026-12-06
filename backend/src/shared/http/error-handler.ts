import type { Request, Response, NextFunction } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { AppError, type ErrorCode } from '../domain/errors.js';

interface CuerpoError {
  error: { code: ErrorCode; message: string; details?: unknown };
}

function cuerpo(code: ErrorCode, message: string, details?: unknown): CuerpoError {
  return { error: details === undefined ? { code, message } : { code, message, details } };
}

function desdePostgres(error: { code?: string }): { status: number; body: CuerpoError } | null {
  switch (error.code) {
    case '23505':
      return { status: 409, body: cuerpo('CONFLICTO', 'Ya existe un registro con esos datos') };
    case '23503':
      return { status: 409, body: cuerpo('CONFLICTO', 'La operación viola la integridad referencial: existen registros relacionados') };
    case '23514':
    case '23502':
    case '22001':
      return { status: 422, body: cuerpo('VALIDACION', 'Los datos no cumplen las restricciones del modelo') };
    case 'P0001':
      return { status: 409, body: cuerpo('CONFLICTO', 'El registro es inalterable') };
    default:
      return null;
  }
}

const MENSAJES_MULTER: Partial<Record<string, string>> = {
  LIMIT_FILE_SIZE: 'El archivo supera el tamaño máximo permitido',
  LIMIT_FILE_COUNT: 'Se superó la cantidad máxima de archivos permitida',
  LIMIT_UNEXPECTED_FILE: 'Campo de archivo no esperado',
};

/** body-parser deja el JSON mal formado como un SyntaxError con `status`/`statusCode` 400 y `.body`. */
function esJsonMalFormado(err: unknown): err is SyntaxError {
  return (
    err instanceof SyntaxError &&
    'body' in err &&
    ((err as { status?: unknown }).status === 400 || (err as { statusCode?: unknown }).statusCode === 400)
  );
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.status).json(cuerpo(err.code, err.message, err.details));
    return;
  }

  if (err instanceof MulterError) {
    res.status(400).json(cuerpo('SOLICITUD_INVALIDA', MENSAJES_MULTER[err.code] ?? 'El archivo enviado no es válido'));
    return;
  }

  if (esJsonMalFormado(err)) {
    res.status(400).json(cuerpo('SOLICITUD_INVALIDA', 'El cuerpo de la solicitud no es un JSON válido'));
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({ campo: issue.path.join('.'), mensaje: issue.message }));
    res.status(422).json(cuerpo('VALIDACION', 'Error de validación en los datos', details));
    return;
  }

  if (typeof err === 'object' && err !== null && 'code' in err) {
    const mapeado = desdePostgres(err as { code?: string });
    if (mapeado) {
      res.status(mapeado.status).json(mapeado.body);
      return;
    }
  }

  console.error('Error no controlado:', err);
  res.status(500).json(cuerpo('ERROR_INTERNO', 'Ocurrió un error interno en el servidor'));
}
