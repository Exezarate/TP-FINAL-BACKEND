# Backend de TALLER PRO

API REST en JavaScript con Node.js 22.12 o superior, Express, MongoDB, Mongoose, bcrypt, JWT, Nodemailer, dotenv, CORS y Helmet.

## Instalación y ejecución

Desde `backend` en PowerShell

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Completá `.env` antes de iniciar el servidor. La base debe admitir transacciones mediante un replica set o un clúster fragmentado. Para correo local se puede usar un servidor de captura que escuche por SMTP, como Mailpit. La conexión y los índices se inicializan antes de abrir el puerto HTTP. [Requisitos de transacciones de MongoDB](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/#availability).

Podés generar un valor para `JWT_SECRET` con una terminal local.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### Variables de entorno

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto de la API. Localmente usa 3000 por defecto y Render proporciona su valor. |
| `MONGODB_URI` | URI con acceso a la base del taller. Usá una base dedicada. |
| `JWT_SECRET` | Secreto de firma de al menos 32 bytes. |
| `JWT_EXPIRES_IN` | Vigencia del JWT, con unidad. Ejemplo `1h`. |
| `EMAIL_HOST` y `EMAIL_PORT` | Servidor y puerto SMTP. Usá la combinación que indique el proveedor. |
| `EMAIL_USER` y `EMAIL_PASSWORD` | Credenciales SMTP. Se completan juntas. Un buzón local sin autenticación puede dejar ambas vacías. |
| `EMAIL_FROM` | Remitente autorizado por el proveedor. |
| `FRONTEND_URL` | Origen del frontend para CORS y enlaces de correo. |
| `WORKSHOP_ALLOWED_EMAILS` | Lista opcional, separada por comas, de quienes conservan acceso al taller compartido anterior. Cada cuenta verificada fuera de esa lista accede a su propio taller. |

## Arquitectura y datos

Las rutas enlazan middlewares y controladores. Los validadores comprueban campos y formatos. Los servicios toman decisiones de negocio y coordinan las transacciones. Los repositorios concentran el acceso a MongoDB. En `models/` se definen esquemas e índices.

| Modelo | Relaciones y responsabilidad |
| --- | --- |
| `User` | Cuenta, correo único verificado y autoría de órdenes, cambios de estado y movimientos. |
| `Customer` | Titular con datos de contacto, dispositivos y órdenes asociadas. |
| `Device` | Pertenece a un cliente. Tiene historial de órdenes y número de serie único si se informa. |
| `Category` | Catálogo compartido por órdenes y productos. |
| `RepairOrder` | Relaciona cliente, dispositivo, categoría y usuario creador. Contiene diagnóstico, montos e historial de estados. |
| `Product` | Repuesto o accesorio con SKU único, categoría, precios y stock. |
| `StockMovement` | Registro inmutable por producto y usuario, con valores antes y después y vínculo opcional a una orden. |
| `Counter` | Secuencia interna para números de orden. |

Las órdenes empiezan en `RECEIVED`. Para comenzar la reparación se requiere presupuesto y para finalizarla se requiere costo final. La cancelación deja un motivo en el historial. La salida de un repuesto actualiza stock y movimiento dentro de la misma transacción. Los importes **ARS** se envían como cadenas decimales. El [contrato de la Fase 1](../FASE-1.md) detalla los estados, filtros y reglas de baja.

## Endpoints

La API usa el prefijo `/api`. Los listados reciben `page` y `limit`, con límite máximo de 100. Los ejemplos de cada endpoint están en la [colección Postman](postman/Taller%20PRO.postman_collection.json).

| Área | Rutas |
| --- | --- |
| Públicos | `GET /health`, `GET /examples` |
| Autenticación | `POST /auth/register`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/login`, `GET /auth/me` |
| Catálogos | `GET`, `POST /customers`, `/devices`, `/categories`, `/products`. En cada recurso, `GET`, `PUT`, `DELETE /:id`. |
| Reparaciones | `GET`, `POST /repairs`. `GET`, `PUT /repairs/:id`. `PATCH /repairs/:id/status`, `GET /repairs/:id/history`, `POST /repairs/:id/parts`. |
| Stock | `GET`, `POST /stock-movements`, `GET /stock-movements/:id` |
| Dashboard | `GET /dashboard`, `POST /dashboard/examples` |

Usá el enlace recibido para verificar el correo, luego iniciá sesión con `POST /api/auth/login`. Las rutas operativas reciben `Authorization: Bearer <JWT>` y consultan únicamente el taller de la cuenta autenticada.

La vista pública `GET /api/examples` devuelve órdenes y repuestos ficticios para la demostración. El registro acepta el booleano opcional `includeExampleData`. Con `true`, la verificación carga un taller personal de ejemplo. `POST /api/dashboard/examples` permite la misma carga desde una sesión personal y devuelve `loaded: false` si ya se realizó. Los ejemplos se insertan una sola vez dentro de una transacción.

Ejemplo de `POST /api/customers`

```json
{
  "name": "Cliente de ejemplo",
  "phone": "555-0102"
}
```

La API responde `201 Created`.

```json
{
  "data": {
    "id": "000000000000000000000002",
    "name": "Cliente de ejemplo",
    "phone": "555-0102",
    "createdAt": "2026-12-01T13:00:00.000Z",
    "updatedAt": "2026-12-01T13:00:00.000Z"
  }
}
```

Los cuerpos de error contienen `error.code`, `error.message` y, si corresponde, `error.details`. La creación de un movimiento o de una salida por repuesto requiere `Idempotency-Key`. Reutilizá la clave para el mismo cuerpo si reintentás una operación cuya respuesta se perdió.

## Pruebas

```powershell
npm test
npm run test:browser
```

Las suites levantan un replica set descartable y un servidor SMTP local para comprobar la entrega de los enlaces. La primera ejecución puede descargar el binario oficial de MongoDB. La suite de navegador necesita las dependencias de `frontend` instaladas. En Windows usa Microsoft Edge. Podés indicar otro ejecutable Chromium con `TALLER_PRO_BROWSER`. El entorno de pruebas se borra al terminar. Las suites no usan Atlas ni un buzón de producción.

## Despliegue en Vercel

Importá el repositorio con **Root Directory** backend y preset Express. El archivo index.js exporta la aplicación para Vercel Functions y abre la conexión a MongoDB al recibir la primera solicitud. En Vercel, agregá MONGODB_URI, JWT_SECRET, JWT_EXPIRES_IN, FRONTEND_URL, EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASSWORD y EMAIL_FROM. Usá el origen real del frontend, una base dedicada y un remitente autorizado.

Probá GET /api/health después del despliegue. El estado 200 confirma la conexión y el estado 503 indica que falta configurar la API o que la base no responde. El registro y el reenvío requieren un proveedor SMTP. Mientras falte esa configuración, devuelven 503 con el código EMAIL_UNAVAILABLE y el registro no crea cuentas pendientes. Probá la verificación con un correo propio al configurar el proveedor. [Express en Vercel](https://vercel.com/docs/frameworks/backend/express).

## Despliegue en Render y Atlas

Creá un clúster de Atlas que admita transacciones, un usuario de aplicación con acceso a la base y entradas de red para las direcciones de salida del servicio de Render. La URI queda en `MONGODB_URI` y se carga en el entorno del servicio. [Lista de acceso de Atlas](https://www.mongodb.com/docs/atlas/security/ip-access-list/).

Importá el repositorio de GitHub en Render como Blueprint o creá un Web Service de Node con los siguientes valores. [Blueprints de Render](https://render.com/docs/blueprint-spec). [Guía de Express en Render](https://render.com/docs/deploy-node-express-app).

| Campo de Render | Valor |
| --- | --- |
| Root Directory | `backend` |
| Build Command | `npm ci --omit=dev` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |

Agregá `NODE_ENV=production` al servicio. Completá las variables con el dominio real de Vercel, la URI de Atlas y los datos del proveedor de correo. Comprobá la entrega desde el entorno publicado. En el plan Free, Render bloquea los puertos SMTP 25, 465 y 587. [Política de SMTP en Render](https://render.com/articles/can-i-send-email-over-smtp-from-render).
