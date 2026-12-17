# Frontend de TALLER PRO

Interfaz en español para administrar el taller técnico. Usa React, Vite, React Router, Axios, Lucide y CSS organizado por componentes y pantallas.

## Instalación y ejecución

Desde `frontend` en PowerShell

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

En `.env`, configurá `VITE_API_URL` con la dirección del backend incluido el prefijo `/api`. El valor local de ejemplo es `http://localhost:3000/api`. Agregá el origen que informa Vite a `FRONTEND_URL` del backend para que habilite CORS correctamente.

## Estructura

| Directorio | Responsabilidad |
| --- | --- |
| `src/app` | Navegación, sesión en memoria, layout y formatos localizados. |
| `src/api` | Cliente Axios, consultas cancelables y mutaciones. |
| `src/components` | Tablas, filtros, selectores, formularios, diálogos y mensajes. |
| `src/features` | Autenticación, dashboard, catálogo, órdenes, stock y perfil. |
| `src/styles` | Estilos base, componentes, navegación y pantallas adaptables. |

## Pantallas y flujos

- Inicio de sesión, registro, reenvío y verificación del correo.
- Dashboard con indicadores y actividad de la API.
- Panel principal con reparaciones, inventario y movimientos. Al iniciar sesión, el mismo panel incluye los catálogos y los controles de edición. La base se inicializa con datos ficticios.
- Clientes con detalle, dispositivos e historial de reparaciones.
- Dispositivos con su titular, datos técnicos e historial.
- Órdenes con creación, edición, transiciones de estado, historial y repuestos.
- Inventario con productos, categorías y movimientos de stock.
- Perfil de usuario con estado de verificación y acceso al taller.

Las pantallas consultan la API mediante Axios. El frontend guarda el JWT en memoria y lo envía como Bearer. Al recargar o al vencer el token se debe volver a iniciar sesión. Las cuentas verificadas gestionan el mismo taller desde la portada. Los movimientos de stock se pueden registrar en un diálogo del panel principal. Los formularios presentan los errores devueltos por la API y las escrituras de stock usan una clave de idempotencia por operación.

## Compilación y despliegue en Vercel

```powershell
npm run build
npm run preview
```

Importá el repositorio de GitHub en Vercel. Elegí Vite y establecé `frontend` como **Root Directory**. Configurá `VITE_API_URL` con el dominio HTTPS de la API seguido de `/api` y ejecutá el despliegue. La carpeta de salida es `dist`. La reescritura incluida en `vercel.json` permite abrir rutas internas, incluido el enlace de verificación. El origen elegido en Vercel debe coincidir con `FRONTEND_URL` del backend. [Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite#using-vite-to-make-spas).
