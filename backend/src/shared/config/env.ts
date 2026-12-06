/**
 * Configuración tipada de variables de entorno.
 * Lee las variables desde el archivo .env del backend.
 */
export interface AppConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  frontendUrl: string;
  jwtSecret: string;
}

const JWT_SECRET_DESARROLLO = 'servigest-dev-secret-key-change-in-production';

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret && nodeEnv === 'production') {
    throw new Error('JWT_SECRET es obligatorio en producción: configure la variable de entorno antes de iniciar el servidor');
  }

  return {
    port: Number(process.env.PORT) || 3000,
    nodeEnv,
    databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/servigest',
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
    jwtSecret: jwtSecret || JWT_SECRET_DESARROLLO,
  };
}
