# 🛠️ ServiGest Ecuador

> Marca visual del producto: **ODÍN**. Demo desplegada: **https://servigest-web.onrender.com** (ver la sección «Despliegue (demo)»).

Plataforma web para la gestión integral de solicitudes de servicio técnico y mantenimiento empresarial, con control de acceso basado en **4 roles**: `ADMIN`, `COORDINADOR`, `TECNICO` y `CLIENTE`.

---

## 🎯 ¿Qué soluciona?

Centraliza y automatiza el flujo completo de atención técnica entre empresas clientes, coordinadores operativos y técnicos de campo:

* **Trazabilidad de solicitudes**: Registro de incidencias, aprobación, priorización por SLA, asignación de técnicos, seguimiento de estados, comentarios y evidencias adjuntas.
* **Control operativo por rol**:
  * **`ADMIN`**: Administración del sistema (usuarios, clientes, sedes, técnicos, catálogos, parámetros, auditoría y métricas globales).
  * **`COORDINADOR`**: Recepción, priorización, aprobación, asignación/reasignación de solicitudes y monitoreo de carga técnica.
  * **`TECNICO`**: Atención de solicitudes asignadas, registro de avances/evidencias y gestión de disponibilidad.
  * **`CLIENTE`**: Creación y seguimiento de solicitudes de su empresa/sede.

---

## 🧰 Tecnologías Usadas

* **Backend**: Node.js (≥ 22), Express 5, TypeScript, PostgreSQL (`pg`), Zod, JWT (`jsonwebtoken`), Argon2, Multer, Pino, Helmet, CORS y Express Rate Limit.
* **Frontend**: React 19, TypeScript, Vite, React Router 7, Axios, Material UI (`@mui/material`), Recharts, Lucide React y Design Tokens (`tokens.css`).
* **Pruebas y Calidad**: Vitest, Supertest, Testing Library (`jsdom`), ESLint, Oxlint y TypeScript (`tsc --noEmit`).
* **Documentación y Contrato**: OpenAPI 3 (`docs/api/openapi.yaml`), DDL PostgreSQL (`docs/database/db-serviGest.sql`) y Design System (`docs/design/`).

---

## 🏗️ Estructura y Arquitectura del Proyecto

```text
proyecto-p1-serviGest/
├── docs/                       # Fuente de verdad: OpenAPI, DDL PostgreSQL y tokens de diseño
├── backend/                    # API REST (Monolito modular con Clean Architecture)
│   ├── src/
│   │   ├── main.ts             # Arranque del servidor HTTP (puerto 3000 por defecto)
│   │   ├── server.ts           # Configuración de Express, CORS, JSON y montaje de rutas /api
│   │   ├── container.ts        # Composición de dependencias y módulos
│   │   ├── routes.ts           # Endpoints base (/api/health, /api/saludo)
│   │   ├── shared/             # Config (.env), conexión/UnitOfWork PostgreSQL, errores y HTTP
│   │   └── modules/            # Módulos de negocio aislados en 4 capas
│   └── tests/                  # Pruebas unitarias (tests/unit) e integración (tests/integration)
└── frontend/                   # SPA React + Vite (Arquitectura modular por feature)
    └── src/
        ├── App.tsx             # Enrutamiento principal y protección por roles
        ├── shared/             # Cliente Axios (/api), AuthContext, layout y Design System
        └── modules/            # Pantallas, componentes, hooks y servicios por módulo
```

### Capas de cada módulo
* **Backend (`backend/src/modules/<modulo>/`)**:
  1. `domain/`: Entidades, tipos e interfaces/puertos puros.
  2. `application/`: Casos de uso y reglas de negocio.
  3. `infrastructure/`: Repositorios PostgreSQL y adaptadores técnicos.
  4. `presentation/`: Rutas Express y validación de entrada con Zod.
  5. `index.ts`: Ensamblaje del módulo y exportación de `routes`.
* **Frontend (`frontend/src/modules/<modulo>/`)**: organizado en `pages/`, `components/`, `services/`, `hooks/` y `types/`, consumiendo `/api` mediante el cliente Axios con inyección automática de token JWT.

---

## 📦 Módulos y Funcionalidades

| Módulo | Estado | Funcionalidades principales |
| :--- | :--- | :--- |
| **`auth`** | Implementado | Login JWT (`POST /api/auth/login`), perfil de usuario, cambio y recuperación/restablecimiento de contraseña, middleware `authenticate`. |
| **`users`** | Implementado | CRUD de usuarios internos (`ADMIN` y `COORDINADOR`), gestión exclusiva del rol `ADMIN`. |
| **`requests`** *(Core)* | Implementado | Ciclo de vida de solicitudes: creación, listado con filtros, aprobación/priorización, asignación a técnicos, cambio de estado, historial, comentarios y evidencias adjuntas. |
| **`clients`** | Implementado | Gestión de empresas clientes y sus sedes físicas (CRUD para `ADMIN`, consulta para `COORDINADOR`). |
| **`technicians`** | Implementado | Ficha de técnicos, especialidades, carga activa y disponibilidad. |
| **`catalogs`** | Implementado | Catálogos de especialidades, categorías de averías, prioridades con SLA y parámetros operativos. |
| **`dashboard`** | Implementado | KPIs de cumplimiento de SLA, carga por técnico y gráficos por rol. |
| **`notifications`** | Implementado | Notificaciones de eventos en solicitudes. |
| **`audit`** | Implementado | Registro inalterable de acciones y eventos del sistema (`ADMIN`). |

---

## 🚀 Instalación en Otra Máquina y Uso

### 1. Requisitos previos
* **Node.js** `>= 22` y **npm**
* **PostgreSQL** `15+`
* **Git**

### 2. Clonar el repositorio
```bash
git clone <url-del-repositorio>
cd proyecto-p1-serviGest
```

### 3. Configurar la Base de Datos
1. Crear la base de datos `servigest` en PostgreSQL:
   ```bash
   psql -U postgres -c "CREATE DATABASE servigest;"
   ```
2. Crear el esquema con **una** de estas dos opciones (no ambas):
   * Desde `backend/`, con las migraciones: `npm run migrate` (aplica `src/shared/db/migrations/*.sql` y las registra en `schema_migrations`; es idempotente).
   * O con el script completo:
     ```bash
     psql -U postgres -d servigest -f docs/database/db-serviGest.sql
     ```
   > **Nota:** `db-serviGest.sql` crea únicamente la estructura de tablas, restricciones, índices y triggers. Los datos iniciales y usuarios de prueba se cargan con el comando `npm run seed` del backend (paso 4).

### 4. Configurar y levantar el Backend
```bash
cd backend
npm install
```

Crea el archivo `backend/.env` con las variables de entorno necesarias:
```env
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:tu_password@localhost:5432/servigest
FRONTEND_URL=http://localhost:5173
JWT_SECRET=servigest_clave_jwt_2026
# Opcionales
# UPLOADS_DIR=./uploads          # carpeta de adjuntos
# TIMEZONE=America/Guayaquil     # zona horaria para fechas y plazos
```
> `.env` no se versiona (está en `.gitignore`); cada ambiente define sus propios valores. En producción `JWT_SECRET` es obligatorio.

Carga los roles, estados, prioridades y usuarios de prueba en la base de datos:
```bash
npm run seed
```

Inicia el servidor en modo desarrollo:
```bash
npm run dev
```
* API disponible en `http://localhost:3000`
* Verificar salud y conexión a PostgreSQL en: `GET http://localhost:3000/api/health`

Para compilar y ejecutar en producción:
```bash
npm run build
npm start
```

### 5. Configurar y levantar el Frontend
En otra terminal, desde la raíz del proyecto:
```bash
cd frontend
npm install
npm run dev
```
* Aplicación disponible en `http://localhost:5173`
* En desarrollo, Vite redirige automáticamente las peticiones `/api` hacia `http://localhost:3000` (configurable mediante `VITE_API_PROXY`).

Para compilar y previsualizar el build de producción:
```bash
npm run build
npm run preview
```

---

## ☁️ Despliegue (demo)

La demo corre en servicios con plan gratuito, sin cambios en el código:

| Parte | Servicio | Configuración |
| :--- | :--- | :--- |
| Frontend | Render · Static Site — https://servigest-web.onrender.com | Root `frontend` · Build `npm install && npm run build` · Publish `dist` |
| Backend | Render · Web Service — https://proyecto-p1-servigest.onrender.com | Root `backend` · Build `npm install --include=dev && npm run build` · Start `npm start` |
| Base de datos | Neon (PostgreSQL administrado) | Esquema con `npm run migrate` y datos con `npm run seed`, apuntando `DATABASE_URL` a Neon |

* **Reglas del Static Site** (Redirects/Rewrites, en este orden): `/api/*` → `https://proyecto-p1-servigest.onrender.com/api/*` (Rewrite) y `/*` → `/index.html` (Rewrite). Así el frontend sigue llamando a `/api` igual que con el proxy de Vite.
* **Variables del backend:** `NODE_VERSION=22`, `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET` y `FRONTEND_URL=https://servigest-web.onrender.com`. Los secretos se configuran solo en el panel del proveedor.
* **Comprobar:** `GET https://proyecto-p1-servigest.onrender.com/api/health` debe responder `"database":"connected"`.
* **Limitaciones del plan gratuito:** el backend se suspende tras 15 min sin uso (la primera petición tarda cerca de un minuto), los adjuntos no persisten entre redespliegues y las cuentas de prueba son públicas.

---

## 🧪 Cómo Probar el Proyecto

### Pruebas y verificaciones del Backend
Desde la carpeta `backend/`:
```bash
# Ejecutar toda la suite de pruebas (Vitest)
npm test

# Solo pruebas unitarias
npm run test:unit

# Solo pruebas de integración
npm run test:integration

# Reporte de cobertura
npm run test:coverage

# Verificación de tipos y linter
npm run typecheck
npm run lint
```

### Pruebas y verificaciones del Frontend
Desde la carpeta `frontend/`:
```bash
# Ejecutar pruebas de componentes y rutas (Vitest + Testing Library)
npm test

# Verificación de tipos y linter
npm run typecheck
npm run lint
```

---

## 🔑 Credenciales de Prueba

Cuentas que crea `npm run seed` (backend) para probar los 4 roles del sistema. **Todas usan la misma contraseña: `Odin2026`.**

| Rol | Correo | Contraseña | Alcance principal |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | `admin@odin.ec` | `Odin2026` | Gestión de colaboradores, clientes y sedes, catálogos, parámetros, auditoría y reportes |
| **`COORDINADOR`** | `coordinador@odin.ec` | `Odin2026` | Bandeja de solicitudes, priorización, aprobación y asignación; consulta de técnicos y clientes |
| **`TECNICO`** | `tecnico@odin.ec` | `Odin2026` | Atención de solicitudes asignadas (Redes, Equipos de cómputo, Impresión) |
| **`TECNICO`** | `carlos.vera@odin.ec` | `Odin2026` | Atención de solicitudes asignadas (Climatización, Electricidad) |
| **`CLIENTE`** | `cliente@odin.ec` | `Odin2026` | **Empresa Demo S.A.** — tiene **Matriz y Sucursal Norte** (sirve para probar la elección de lugar) |
| **`CLIENTE`** | `santalucia@odin.ec` | `Odin2026` | Clínica Santa Lucía S.A. — solo Matriz |
| **`CLIENTE`** | `andina@odin.ec` | `Odin2026` | Comercial Andina Cía. Ltda. — solo Matriz |

> El seed es idempotente: puedes ejecutarlo varias veces sin duplicar datos, y restablece estas contraseñas. También carga el catálogo base de servicios (6 especialidades y 15 categorías).
>
> **Reiniciar los datos de prueba:** la auditoría y el historial de solicitudes son inalterables (triggers de base de datos), por lo que las cuentas con actividad no se pueden eliminar, solo desactivar. Para volver a un estado limpio hay que vaciar las tablas (`TRUNCATE ... RESTART IDENTITY CASCADE`, que no activa esos triggers) y volver a ejecutar `npm run seed`.
