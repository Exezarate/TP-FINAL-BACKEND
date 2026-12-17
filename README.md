# TALLER PRO

Aplicación web para administrar clientes, dispositivos, órdenes de reparación, repuestos e inventario de un taller técnico.

| Proyecto | Tecnología y uso |
| --- | --- |
| [backend](backend/README.md) | API REST con Express, Mongoose, JWT y verificación de correo por SMTP. |
| [frontend](frontend/README.md) | Aplicación React en español con Vite, React Router y Axios. |

El [diseño de la Fase 1](FASE-1.md) contiene el modelo, las relaciones, las reglas de negocio y el contrato de la API. La [colección Postman](backend/postman/Taller%20PRO.postman_collection.json) incluye solicitudes y respuestas de ejemplo. El backend suma un endpoint público de disponibilidad para Render, `GET /api/health`.

## Inicio local

1. Instalá Node.js 22.12 o superior. Tené disponible MongoDB Atlas o un replica set local y un buzón SMTP de pruebas.
2. En `backend`, instalá las dependencias con `npm ci`. Copiá `.env.example` a `.env` y completá la conexión, la configuración de correo y un JWT secreto. Ejecutá `npm run dev`.
3. En otra terminal, dentro de `frontend`, instalá con `npm ci`. Copiá `.env.example` a `.env` y ejecutá `npm run dev`.
4. Abrí la URL local para ver el mismo taller público que consultan los visitantes. En **Área de gestión**, registrá y verificá un correo. Configurá el correo del responsable en `WORKSHOP_ADMIN_EMAIL` para habilitar la edición del taller compartido.

## Publicación en Vercel

Los dos servicios están publicados en Vercel. [Sitio público](https://tp-final-frontend-beta.vercel.app) · [Área de gestión](https://tp-final-frontend-beta.vercel.app/gestion) · [Estado de la API](https://tp-final-backend-ashen.vercel.app/api/health).

1. Importá el mismo repositorio de GitHub dos veces como proyectos de Vercel. Usá **Root Directory** backend con el preset Express y **Root Directory** frontend con el preset Vite.
2. En el proyecto de la API, cargá las variables del [README del backend](backend/README.md). MongoDB Atlas debe admitir transacciones y ser accesible desde el entorno de la API. El proveedor SMTP debe aceptar conexiones desde Vercel.
3. En el proyecto web, configurá VITE_API_URL con la URL HTTPS de la API seguida de /api. En la API, configurá FRONTEND_URL con el origen público del frontend. Volvé a desplegar tras cargar esos valores.
4. Comprobá /api/health, la apertura directa de /verificar-correo y un registro completo con un buzón real.

## Registro de avance

| Fase | Estado |
| --- | --- |
| 1. Análisis y arquitectura | Diseño documentado. |
| 2. Backend | API, MongoDB, transacciones y dashboard implementados. |
| 3. Autenticación | Registro, verificación, login, reenvío y acceso operativo implementados. |
| 4. Frontend | Pantallas y navegación en español implementadas. |
| 5. Integración | Flujos del frontend conectados con la API real. |
| 6. Pruebas | Diez pruebas de API y un recorrido completo en navegador aprobados con MongoDB y SMTP locales. Interfaz comprobada a 320, 375, 768, 1024, 1440 y 2000 px en las pantallas principales. |
| 7. Documentación y despliegue | Guías y colección Postman disponibles. Frontend y API publicados en Vercel con MongoDB Atlas. Conexión SMTP comprobada en producción. |
