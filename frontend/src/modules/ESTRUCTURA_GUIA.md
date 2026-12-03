# Estructura Modular del Frontend

Cada módulo agrupa las vistas y componentes específicos de un área funcional del sistema.

```
src/modules/<nombre-modulo>/
├── components/        # Componentes privados de este módulo (modales, filtros, formularios)
└── pages/             # Pantallas completas asociadas a las rutas del módulo
```

---

## Mapeo de Pantallas por Rol (según `docs/design/design-system.md`)

El frontend está estructurado sobre **4 roles**, identificados mediante el atributo:
```html
<html data-theme="light|dark" data-role="admin|coordinador|tecnico|cliente">
```

| Módulo | Pantallas Figma | Roles que lo Usan | Descripción |
| :--- | :--- | :--- | :--- |
| **`auth/`** | Login, Recuperar contraseña | Todos | Inicio de sesión, manejo de token JWT y redirección por rol. |
| **`dashboard/`** | `A1`, `CO1`, `T1` | `ADMIN`, `COORDINADOR`, `TECNICO` | `A1`: Reportes globales · `CO1`: Dashboard operativo (cola del día) · `T1`: Mi panel (técnico). |
| **`requests/`** | `A2`, `CO2`, `CO3`, `T2-T4`, `C1-C4` | Todos | Flujo completo: Crear solicitud (Cliente), Bandeja y Asignar (Coordinador), Atender (Técnico), Consulta (Admin). |
| **`clients/`** | `A7`, `A8`, `CO6` | `ADMIN`, `COORDINADOR`, `CLIENTE` | Gestión de empresas clientes y sus sedes físicas. |
| **`technicians/`**| `A5`, `CO4`, `CO5` | `ADMIN`, `COORDINADOR`, `TECNICO` | `A5`: CRUD · `CO4`: Carga del equipo (0 a 5 barras) · `CO5`: Consulta de técnicos. |
| **`users/`** | `A4`, `A6` | `ADMIN` | Listado y creación de usuarios internos (Admin / Coordinador). |
| **`catalogs/`** | `A9` | `ADMIN` (CRUD), Todos (Selectores) | Administración de especialidades, categorías, prioridades y parámetros. |
| **`notifications/`**| `A10`, `CO7`, Panel rápido | Todos | Campanita de la barra superior y panel desplegable de notificaciones. |
| **`audit/`** | `A2` (Auditoría) | `ADMIN` | Visualización inalterable de registros de auditoría. |

---

## Componentes compartidos (sistema de diseño)

Las pantallas siguen el archivo de Figma `ServiGest` (página **Wireframes v2 · Consolidado**) y las reglas de `docs/design/usage-rules.md`. Antes de crear un componente, busca aquí uno que ya lo resuelva.

| Carpeta | Componentes | Figma |
| :--- | :--- | :--- |
| `atoms/` | `Button` / `ButtonLink` (primary, secondary, ghost, danger) · `Badge` (neutral, role, success, warning, danger) · `Field`, `SelectField`, `TextAreaField` · `Avatar` · `Prioridad` (barras) · `Interruptor` · `Progreso` · `Marcador` | DS · Átomos |
| `molecules/` | `Aviso` (alerta, error, correcto, info) · `Persona` · `Pestanas` · `Paginacion` · `RequisitosPassword` | DS · Células |
| `organisms/` | `EncabezadoPagina` · `Tarjeta` · `ModuloPendiente` | DS · Organismos |
| `layout/` | `AppLayout` (plantilla) · `Sidebar` · `Topbar` · `menu.ts` (menú por rol) · `RutaProtegida` | DS · Plantillas |

Estilos:
* `styles/tokens.css`: las variables exportadas de Figma. **No se editan a mano**: se cambian en Figma y se vuelven a exportar (ver `docs/design/README.md`).
* `styles/components.css` y `styles/layout.css`: clases de los componentes (`.tabla`, `.filtros`, `.columnas`, `.pila`, `.fila`…), hechas solo con tokens.
* Estilos propios de un módulo: en `modules/<modulo>/<modulo>.css`, importados desde la página (ver `auth.css` o `requests.css`).

### Cómo integrar tu módulo

1. **Ruta**: en `src/App.tsx`, quita tu entrada de la lista `PENDIENTES` y agrega tu `<Route>` con tu página. El menú lateral ya apunta a esa ruta.
2. **Estructura de la pantalla**: empieza con `<EncabezadoPagina titulo subtitulo acciones />` y arma el contenido con `Tarjeta`, `Pestanas`, la barra `.filtros` y la tabla `.tabla` dentro de `.tabla-contenedor`. Usa `UsuariosPage` o `SolicitudesPage` como ejemplo.
3. **Color**: nunca escribas colores fijos. El color del rol es `var(--color-accent)` (texto encima: `var(--color-accent-ink)`); los estados usan `success`, `warning` y `danger`. Así tu pantalla funciona en los cuatro roles y en modo oscuro.
4. **Miga de pan**: se arma sola desde el menú. Para un detalle, llama a `useMigas([{ texto: 'Técnicos', ruta: '/technicians' }, { texto: nombre }])`.
5. **Datos que aún no da la API**: no los simules. Muestra `<Marcador titulo="Qué falta y de quién depende" />`.
6. **Errores de la API**: `mensajeDeError(err, 'texto por defecto')` de `shared/utils/errores.ts`, mostrado con `<Aviso tono="error">`.

### Pendientes conocidos para otros módulos

* **Campana (Integrante 4)**: `Topbar.tsx` enlaza a `/notifications` sin contador. Cuando exista el endpoint de pendientes, agrega el contador en ese componente (el diseño usa `--color-danger`).
* **Búsqueda global**: se muestra deshabilitada en la barra superior porque no hay endpoint.
* **Filtros de categoría, sede y técnico en Solicitudes**: se agregan cuando existan los catálogos de `catalogs`, `clients` y `technicians` (Integrante 2).
* **Tema**: el botón luna/sol de la barra superior guarda la preferencia (`useTema`). La pantalla Configuración puede usar `guardarTema(null)` para la opción "Sistema".
