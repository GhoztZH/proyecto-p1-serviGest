import express from 'express';
import { MulterError } from 'multer';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../../../src/shared/http/error-handler.js';

function appCon(ruta: string, lanzar: () => never) {
  const app = express();
  app.use(express.json());
  app.get(ruta, (_req, _res) => {
    lanzar();
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler (D6/D7: ya no responde 500 para errores esperables)', () => {
  it('D6: un JSON mal formado en el cuerpo responde 400, no 500', async () => {
    const app = express();
    app.use(express.json());
    app.post('/api/eco', (req, res) => res.json(req.body));
    app.use(errorHandler);

    const respuesta = await request(app)
      .post('/api/eco')
      .set('Content-Type', 'application/json')
      .send('{"email": "a@b.com",'); // JSON incompleto a propósito

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('SOLICITUD_INVALIDA');
  });

  it('D7: un MulterError (archivo muy grande) responde 400, no 500', async () => {
    const error = new MulterError('LIMIT_FILE_SIZE');
    const app = appCon('/api/adjuntos', () => {
      throw error;
    });

    const respuesta = await request(app).get('/api/adjuntos');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('SOLICITUD_INVALIDA');
    expect(respuesta.body.error.message).toMatch(/tamaño máximo/);
  });

  it('D7: un campo de archivo no esperado también responde 400 con un mensaje legible', async () => {
    const error = new MulterError('LIMIT_UNEXPECTED_FILE');
    const app = appCon('/api/adjuntos', () => {
      throw error;
    });

    const respuesta = await request(app).get('/api/adjuntos');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.message).toMatch(/Campo de archivo no esperado/);
  });

  it('un error no controlado sigue devolviendo 500 (no se oculta un bug real)', async () => {
    const app = appCon('/api/falla', () => {
      throw new Error('boom');
    });

    const respuesta = await request(app).get('/api/falla');

    expect(respuesta.status).toBe(500);
    expect(respuesta.body.error.code).toBe('ERROR_INTERNO');
  });
});
