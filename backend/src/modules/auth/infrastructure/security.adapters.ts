import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import type { PasswordHasher } from '../../../shared/application/ports.js';
import { UnauthorizedError } from '../../../shared/domain/errors.js';
import type { TokenEmitido, TokenService, TokenVerificado } from '../domain/auth.types.js';

export class Argon2Hasher implements PasswordHasher {
  hash(plain: string): Promise<string> {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }
}

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly minutosVigencia: number,
  ) {}

  /**
   * Huella de la contraseña vigente: HMAC del hash guardado con el secreto del servidor.
   * Va dentro del token (que es legible), por eso no se usa el hash tal cual: sin el secreto no revela nada.
   */
  private huella(passwordHash: string): string {
    return createHmac('sha256', this.secret).update(passwordHash).digest('base64url').slice(0, 22);
  }

  credencialVigente(token: TokenVerificado, passwordHash: string): boolean {
    if (!token.credencial) return false;
    const esperada = Buffer.from(this.huella(passwordHash));
    const recibida = Buffer.from(token.credencial);
    return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
  }

  emitir(usuarioId: number, passwordHash: string): TokenEmitido {
    const jti = randomUUID();
    const expiraEn = new Date(Date.now() + this.minutosVigencia * 60_000);
    const token = jwt.sign({ pwd: this.huella(passwordHash) }, this.secret, {
      algorithm: 'HS256',
      subject: String(usuarioId),
      jwtid: jti,
      expiresIn: this.minutosVigencia * 60,
    });
    return { token, jti, expiraEn };
  }

  verificar(token: string): TokenVerificado {
    try {
      const payload = jwt.verify(token, this.secret, { algorithms: ['HS256'] });
      if (typeof payload === 'string' || !payload.sub || !payload.jti || !payload.exp) throw new Error('claims');
      const usuarioId = Number(payload.sub);
      if (!Number.isInteger(usuarioId)) throw new Error('sub');
      const credencial = typeof payload.pwd === 'string' ? payload.pwd : null;
      return { usuarioId, jti: payload.jti, expiraEn: new Date(payload.exp * 1000), credencial };
    } catch {
      throw new UnauthorizedError('El token no es válido o ha expirado');
    }
  }
}
