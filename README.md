# TALLER PRO

Aplicación web para administrar clientes, dispositivos, órdenes de reparación, repuestos e inventario de un taller técnico.

| Proyecto | Tecnología y uso |
| --- | --- |
| [backend](backend/README.md) | API REST con Express, Mongoose, JWT y verificación de correo por SMTP. |
| [frontend](frontend/README.md) | Aplicación React en español con Vite, React Router y Axios. |

El [diseño de la Fase 1](FASE-1.md) contiene el modelo, las relaciones, las reglas de negocio y el contrato de la API. La [colección Postman](backend/postman/Taller%20PRO.postman_collection.json) incluye solicitudes y respuestas de ejemplo. El backend suma un endpoint público de disponibilidad para Render, `GET /api/health`.

## Inicio local

1. Instalá Node.js 22.12 o superior. Tené disponible MongoDB Atlas o un replica set local y un buzón SMTP de pruebas.
2. En `backend`, instalá las dependencias con `npm ci`. Copiá `.env.example` a `.env` y completá la conexión, la configuración de correo y un JWT secreto. Agregá tu correo a `WORKSHOP_ALLOWED_EMAILS`. Ejecutá `npm run dev`.
3. En otra terminal, dentro de `frontend`, instalá con `npm ci`. Copiá `.env.example` a `.env` y ejecutá `npm run dev`.
4. Abrí la URL local que informa Vite, registrá tu cuenta, verificá el enlace del buzón e iniciá sesión. Cargá una categoría y un cliente antes de agregar el primer dispositivo y la orden.

## Publicación

1. Cargá este proyecto en un repositorio de GitHub y vinculalo con [Render](https://render.com/docs/monorepo-support). Podés aplicar `render.yaml` como Blueprint o crear un Web Service para Node con **Root Directory** `backend`, **Build Command** `npm ci --omit=dev`, **Start Command** `npm start` y **Health Check Path** `/api/health`.
2. Reservá la URL del frontend en Vercel y configurala como `FRONTEND_URL` en Render. Completá también la conexión a Atlas, los correos habilitados y las variables SMTP. Render debe poder comunicarse con Atlas y con el servidor de correo.
3. Importá el mismo repositorio en [Vercel](https://vercel.com/docs/frameworks/frontend/vite) con **Root Directory** `frontend` y preset Vite. Configurá `VITE_API_URL` con la URL HTTPS asignada al backend y el sufijo `/api`.
4. Comprobá la respuesta de `/api/health` y abrí `/verificar-correo` directamente en el dominio de Vercel. Registrá una cuenta de prueba y verificá que el mensaje llegue al buzón configurado.

El Blueprint selecciona el plan gratuito para el backend. Render bloquea el tráfico SMTP de ese plan en los puertos 25, 465 y 587. Antes de publicar, elegí un transporte SMTP que funcione desde el plan elegido y comprobá el envío con ese entorno. [Reglas SMTP de Render](https://render.com/articles/can-i-send-email-over-smtp-from-render).

## Registro de avance

| Fase | Estado |
| --- | --- |
| 1. Análisis y arquitectura | Diseño documentado. |
| 2. Backend | API, MongoDB, transacciones y dashboard implementados. |
| 3. Autenticación | Registro, verificación, login, reenvío y acceso operativo implementados. |
| 4. Frontend | Pantallas y navegación en español implementadas. |
| 5. Integración | Flujos del frontend conectados con la API real. |
| 6. Pruebas | Siete pruebas de API y un recorrido completo en navegador aprobados con MongoDB y SMTP locales. Interfaz comprobada a 320, 375, 768, 1024, 1440 y 2000 px en las pantallas principales. |
| 7. Documentación y despliegue | Guías y configuración preparadas. Publicación y validación con servicios de producción pendientes. |
