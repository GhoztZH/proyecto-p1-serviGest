# Diseño · ServiGest

Todo lo visual de ServiGest sale de un solo sistema de diseño. Este directorio es la referencia escrita; el código vive en `frontend/src/shared/`.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `tokens.css` | Variables CSS exportadas de Figma (tema claro, oscuro y roles). |
| `tokens.json` | Los mismos tokens en formato W3C Design Tokens, para Style Dictionary o Tokens Studio. |
| `build_json.py` | Regenera `tokens.json` desde `tokens.css`. |
| `design-system.md` | Qué hay en el sistema: tokens, componentes, pantallas, mapa Figma → código y pendientes. |
| `usage-rules.md` | Reglas de uso (color, componentes, formularios, tablas, código). |

En el frontend, la misma información está en:

| Archivo | Para qué sirve |
|---|---|
| `frontend/src/shared/styles/tokens.css` | Copia idéntica de `docs/design/tokens.css`. |
| `frontend/src/shared/styles/app.css` | Base global: fuente, colores de fondo y texto, foco, movimiento reducido. |
| `frontend/src/shared/styles/components.css` | Clases de componentes (`.btn`, `.tabla`, `.aviso`…). |
| `frontend/src/shared/styles/layout.css` | Estructura: barra lateral, barra superior, contenido y plantilla de acceso. |
| `frontend/src/shared/components/` | Componentes React: `atoms/`, `molecules/`, `organisms/`, `layout/`. |
| `frontend/src/modules/ESTRUCTURA_GUIA.md` | Cómo integrar un módulo nuevo a la plantilla. |

## Uso

```html
<html data-theme="dark" data-role="tecnico">
```

- `data-theme`: `light` o `dark`. Sin el atributo se sigue la preferencia del sistema. En la aplicación, el botón de la barra superior guarda la elección.
- `data-role`: `admin`, `coordinador`, `tecnico` o `cliente`. Define `--color-accent`, `--color-accent-soft` y `--color-accent-ink`. En la aplicación lo fija `AuthContext` según el usuario.

En componentes, usa siempre `accent*`, nunca el color de un rol concreto:

```tsx
import { Button } from '../../shared/components/atoms/Button';

<Button>Guardar cambios</Button>            // primario: fondo accent, texto accent-ink
<Button variant="ghost">Cancelar</Button>
```

```css
.mi-boton {
  background: var(--color-accent);
  color: var(--color-accent-ink);   /* no uses blanco: en oscuro el acento es claro */
  border-radius: var(--radius-md);
  padding: var(--space-sm) var(--space-lg);
  font: var(--text-cuerpo-medio-weight) var(--text-cuerpo-medio-size) var(--font-family);
}
```

## Reglas esenciales

- Sin colores fijos. Usa variables.
- Fondos suaves (`--color-*-soft`) con texto `--color-text` o el color de su estado, nunca el color del rol.
- Estados: `--color-success`, `--color-warning`, `--color-danger`. La prioridad usa barras; solo Crítica lleva color.
- Componentes existentes antes que marcado nuevo. Reglas completas en `usage-rules.md`.

## Tailwind (opcional)

```js
// tailwind.config.js
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-bg)', surface: 'var(--color-surface)', border: 'var(--color-border)',
        text: 'var(--color-text)', muted: 'var(--color-text-muted)',
        accent: 'var(--color-accent)', 'accent-soft': 'var(--color-accent-soft)', 'accent-ink': 'var(--color-accent-ink)',
        success: 'var(--color-success)', warning: 'var(--color-warning)', danger: 'var(--color-danger)',
      },
      borderRadius: { sm: 'var(--radius-sm)', md: 'var(--radius-md)', lg: 'var(--radius-lg)', xl: 'var(--radius-xl)' },
    },
  },
}
```

## Actualizar desde Figma

1. Cambia el valor en la variable de Figma (modo "Empresarial AA" o "Empresarial AA · Oscuro").
2. Vuelve a exportar `tokens.css` y corre `python3 build_json.py tokens.css tokens.json`.
3. Copia `tokens.css` a `frontend/src/shared/styles/tokens.css` (deben quedar idénticos).
4. Si cambió un componente, actualiza su fila en `design-system.md`, sección 8.1.
5. La página "DS · Tokens (código)" del archivo muestra cada token con su variable CSS y sus valores claro y oscuro.

## Cómo agregar un componente o una pantalla

1. Busca primero en `design-system.md`, sección 8.1. Si existe, reutilízalo.
2. Si no existe, dibújalo en Figma en su página (`DS · Átomos`, `DS · Células` u `DS · Organismos`) y agrega su fila a la sección 8.1 con su archivo de código.
3. Implementa el componente solo con variables de `tokens.css`.
4. Pruébalo en claro y oscuro, y con cada rol que lo use.
5. Si es una pantalla nueva, sigue la lista de `usage-rules.md`, sección 12.

## Dónde está cada parte del diseño

- Pantallas de Figma: página `Wireframes v2 · Consolidado` (claro) y `Wireframes v2 · Oscuro`.
- Anotaciones de cada pantalla: tarjetas dentro de cada marco, con arquitectura de la información, Gestalt y heurísticas de Nielsen.
- Pendientes que faltan por diseñar o implementar: `design-system.md`, sección 10.
