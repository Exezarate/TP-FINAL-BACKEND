# TALLER PRO · Fase 1 de análisis y arquitectura

TALLER PRO centralizará la operación de un taller de reparaciones. El flujo principal empieza con un cliente y su dispositivo, continúa con el diagnóstico y el presupuesto, registra los repuestos usados y termina con la entrega o la cancelación. El inventario y el dashboard se alimentarán de esos registros en MongoDB.

## Alcance y decisiones de diseño

| Punto de la consigna | Decisión propuesta |
| --- | --- |
| Registro público y datos privados | Una instalación para un único taller. Cualquier persona puede registrar y verificar su cuenta. El acceso operativo requiere que su correo verificado figure en `WORKSHOP_ALLOWED_EMAILS`, configurado en el backend. Así se habilita al equipo sin agregar una pantalla de administración. |
| Edición, eliminación e historial | Las órdenes se cancelan mediante un cambio de estado. Los clientes, dispositivos, productos y categorías admiten baja física si carecen de referencias que conservar. |
| Categorías de órdenes y repuestos | Un catálogo común `Category`, con un nombre único por categoría. |
| Stock, repuestos y concurrencia | Todo cambio de cantidad genera un movimiento. La salida de un repuesto y su asociación a la orden se confirman junto con la actualización del producto. |
| Importes y presupuestos | Moneda única propuesta ARS. Presupuesto y costo final se cargan manualmente. El uso de un repuesto queda registrado en inventario y el operador determina qué cobrar. |
| Correo en producción | El transporte SMTP debe funcionar desde Render antes de dar por validado el despliegue del flujo de registro. Los servicios gratuitos de Render bloquean los puertos SMTP salientes `25`, `465` y `587`. [Documentación de Render](https://render.com/articles/can-i-send-email-over-smtp-from-render). |

## Arquitectura y estructura de archivos

Dos proyectos independientes en JavaScript, cada uno con su `package.json`, archivo de bloqueo de dependencias, `.env.example`, `.gitignore` y `README.md`.

```text
frontend/
  src/
    app/          Enrutador, proveedores, rutas protegidas y layout
    api/          Cliente Axios y adaptadores por recurso
    features/     auth, dashboard, customers, devices, repairs,
                  products, categories, stock y profile
    components/   Formularios, tablas, paginación, diálogos y avisos comunes
    styles/       Variables visuales, estilos globales y reglas responsive
    main.jsx     Punto de entrada
  index.html
  vite.config.js
  vercel.json    Reescritura para rutas de la SPA en producción

backend/
  src/
    config/       Entorno, conexión a MongoDB y transporte de correo
    models/       Siete modelos de dominio y el contador de órdenes
    routes/       Métodos, paths y composición de middlewares
    validators/   Reglas de formato para cuerpo, parámetros y consulta
    middlewares/  Autenticación, autorización y manejo de errores
    controllers/  Traducen HTTP a llamadas de servicio y devuelven respuestas
    services/     Reglas de negocio, permisos de operación y transacciones
    repositories/ Consultas, escrituras y agregaciones MongoDB con Mongoose
    utils/        Normalización y utilidades sin reglas de negocio
    app.js        Construcción de la aplicación Express
    server.js     Conexión a MongoDB y arranque HTTP
  tests/          Pruebas de servicios e integración de la API
```

React y React Router manejarán las pantallas y la navegación. Axios centralizará la URL base, el encabezado `Authorization` y el manejo de errores HTTP. El frontend tomará los datos del backend como fuente de verdad. En Express, cada solicitud pasará por rutas y middlewares, controlador, servicio y repositorio. Los modelos definen esquemas e índices. Los servicios toman las decisiones sobre estados, referencias y cantidades.

El frontend consumirá `VITE_API_URL` como URL base, incluido `/api`. En el backend, `dotenv` cargará `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASSWORD`, `EMAIL_FROM`, `FRONTEND_URL` y `WORKSHOP_ALLOWED_EMAILS`. CORS admitirá el origen configurado en `FRONTEND_URL` y los encabezados `Authorization`, `Content-Type` e `Idempotency-Key`. Las credenciales reales quedarán fuera de Git y del bundle de Vite.

## Modelos y relaciones

Los documentos tienen `_id` de tipo `ObjectId`. Las referencias almacenan `ObjectId` y la API los serializa como cadenas. Se usan `createdAt` y `updatedAt` en UTC. `StockMovement` tiene solo `createdAt` porque se conserva como registro inmutable.

| Modelo | Campos de dominio y validaciones |
| --- | --- |
| `User` | `name` y `email` obligatorios, correo normalizado y único. `password` guarda el hash de bcrypt. `isVerified` empieza en `false`. `verificationTokenHash` y `verificationTokenExpires` se completan durante el registro y se eliminan al verificar. |
| `Customer` | `name` obligatorio. `phone` y `email` con al menos una vía de contacto. `address` y `notes` opcionales. El correo del cliente se valida si se carga y puede compartirse entre varios clientes. |
| `Device` | `customer`, `type`, `brand` y `model` obligatorios. `serialNumber` y `description` opcionales. El número de serie es único cuando se informa. |
| `RepairOrder` | `orderNumber`, `customer`, `device`, `category`, `problemDescription`, `status` y `createdBy` obligatorios. `diagnosis`, `estimatedCost`, `finalCost` y `observations` pueden estar vacíos al alta. `statusHistory` embebido guarda `changedAt`, `from`, `to`, `changedBy` y `reason` cuando corresponda. |
| `Product` | `name`, `sku`, `category`, `purchasePrice`, `salePrice` y `minimumStock` obligatorios. `description` opcional. `stock` empieza en cero. `sku` es único y las cantidades son enteras no negativas. |
| `Category` | `name` obligatorio y único tras normalización. `description` opcional. |
| `StockMovement` | `product`, `type`, `quantity`, `previousStock`, `newStock`, `reason` y `user`. `repairOrder` es opcional. `idempotencyKey` es un dato interno que identifica una operación solicitada por un usuario. Los valores de stock anterior y posterior se calculan en el servidor. |
| `Counter` | Documento interno con `_id` `repairOrder` y `sequence` incremental. Genera números como `TP-000001` sin reutilizarlos. |

```mermaid
erDiagram
    CUSTOMER ||--o{ DEVICE : posee
    CUSTOMER ||--o{ REPAIR_ORDER : solicita
    DEVICE ||--o{ REPAIR_ORDER : ingresa_en
    CATEGORY ||--o{ REPAIR_ORDER : clasifica
    CATEGORY ||--o{ PRODUCT : agrupa
    USER ||--o{ REPAIR_ORDER : crea
    USER ||--o{ STOCK_MOVEMENT : registra
    PRODUCT ||--o{ STOCK_MOVEMENT : registra_cambios
    REPAIR_ORDER o|--o{ STOCK_MOVEMENT : vincula_repuestos
```

Los eventos de `statusHistory` también referencian a `User`. `RepairOrder.customer` se conserva para consultar y filtrar el historial del cliente. Al crear una orden, el servicio comprueba que su dispositivo pertenezca al mismo cliente. Una vez que un dispositivo tiene órdenes, su titular queda fijo. La orden conserva cliente, dispositivo, número y creador desde el alta.

Los importes se guardan como `Decimal128` y viajan como cadenas con dos decimales, por ejemplo `"15000.00"`. Se acepta cero. En una orden, `null` representa un importe todavía sin definir. Las cantidades son enteros seguros de JavaScript y se valida también que el stock resultante quede dentro de ese rango.

### Índices y bajas

- Índices únicos sobre `User.email`, `RepairOrder.orderNumber`, `Product.sku`, el nombre normalizado de `Category` y la combinación `(StockMovement.user, StockMovement.idempotencyKey)`. El SKU y el número de serie se recortan y normalizan antes de aplicar unicidad.
- Índice único parcial sobre `Device.serialNumber` cuando contiene una cadena. El servidor omite dicho campo si está vacío. Las colisiones de unicidad se traducen a `409` aunque ocurran entre solicitudes simultáneas. [Índices parciales de MongoDB](https://www.mongodb.com/docs/manual/core/index-partial/).
- Índices sobre referencias y consultas principales. `Device` por cliente, `RepairOrder` por cliente, dispositivo, categoría y estado, `Product` por categoría, y `StockMovement` por producto y orden. Los listados cronológicos usarán índices que acompañen sus filtros y ordenamientos más frecuentes.
- El cliente se elimina si carece de dispositivos y órdenes. El dispositivo se elimina si carece de órdenes. La categoría se elimina si carece de productos y órdenes. El producto se elimina si carece de movimientos. Si hay referencias, la API responde `409` con el motivo.
- La baja y el alta o cambio de una referencia deben coordinarse en transacciones mediante una escritura sobre el documento referenciado, por ejemplo incrementando una revisión interna. Así una baja y un alta concurrentes que dependen del mismo registro se resuelven como escrituras en conflicto. La reasignación de un dispositivo y la creación de su primera orden se coordinan de la misma forma. [Conflictos de escritura en transacciones MongoDB](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/#in-progress-transactions-and-write-conflicts).

## Órdenes de reparación

El alta genera el número, una orden en `RECEIVED` y su primer evento de historial en la misma transacción. El primer evento usa `from = null`. El usuario responsable se toma de la sesión autenticada en cada alta y transición.

| Código en API | Estado en pantalla | Destinos permitidos |
| --- | --- | --- |
| `RECEIVED` | Recibido | `IN_DIAGNOSIS`, `CANCELLED` |
| `IN_DIAGNOSIS` | En diagnóstico | `QUOTE_PENDING`, `CANCELLED` |
| `QUOTE_PENDING` | Presupuesto pendiente | `IN_REPAIR`, `CANCELLED` |
| `IN_REPAIR` | En reparación | `REPAIR_COMPLETED`, `CANCELLED` |
| `REPAIR_COMPLETED` | Reparación finalizada | `DELIVERED`, `CANCELLED` |
| `DELIVERED` | Entregado | Estado terminal |
| `CANCELLED` | Cancelado | Estado terminal |

El operador registra el presupuesto antes de iniciar la reparación y su costo final antes de finalizarla. Al cancelar se exige un motivo. Las órdenes terminales quedan disponibles para consulta. La cancelación conserva los movimientos existentes. Si un repuesto vuelve físicamente al inventario, el operador puede registrar una entrada con el número de orden en el motivo.

El `PUT` de orden permite editar categoría, problema, diagnóstico, presupuesto, costo final y observaciones en estados no terminales. Conserva como obligatorios los importes requeridos por el estado vigente. El `PATCH` de estado recibe el estado esperado por el cliente y el nuevo estado. Si otro operador cambió el estado, el servidor responde `409` y el frontend recarga la orden. El cambio de estado y su evento se escriben juntos en el mismo documento.

## Inventario y repuestos

| Tipo en API | Estado en pantalla | Significado de `quantity` |
| --- | --- | --- |
| `ENTRY` | Entrada | Unidades que se suman. Entero mayor que cero. |
| `EXIT` | Salida | Unidades que se restan. Entero mayor que cero y hasta el stock disponible. |
| `ADJUSTMENT` | Ajuste | Stock objetivo. Entero mayor o igual a cero y distinto del stock actual. |

El alta y la edición ordinaria de productos excluyen `stock` del cuerpo admitido. La carga inicial de existencias se registra como entrada. La condición `stock <= minimumStock` indica stock bajo e incluye productos agotados. El filtro de agotados aplica `stock = 0`.

`POST /api/repairs/:id/parts` registra una salida vinculada si la orden está en `IN_REPAIR`. El servicio realiza una escritura condicional sobre la orden para coordinar la salida con una cancelación o finalización concurrente. Con la misma sesión actualiza el producto aplicando la condición de stock suficiente e inserta el movimiento con cantidades anterior y posterior. Si una escritura falla, se revierte la operación completa. Las entradas, salidas generales y ajustes usan el mismo servicio de inventario. Los entornos local, de pruebas y de despliegue usarán MongoDB con soporte de transacciones, por ejemplo un replica set. [Transacciones en Mongoose](https://mongoosejs.com/docs/transactions.html). [Requisitos de MongoDB](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/#availability).

Los dos endpoints que generan movimientos requieren `Idempotency-Key`. El frontend genera una clave por operación y la reutiliza al reintentar. Si esa clave ya identificaba la misma solicitud del usuario, la API devuelve el movimiento existente con `200`. Si identifica una operación diferente, devuelve `409`. El rechazo por stock insuficiente devuelve `409` y deja intacto el inventario.

## Autenticación y autorización

1. **Registro.** Se validan `name`, `email`, `password` y `confirmPassword`. Se crea una cuenta sin verificar, con contraseña procesada por bcrypt. El servidor genera un token aleatorio de un solo uso, guarda su hash SHA-256 y una expiración propuesta de 24 horas, y envía el enlace con Nodemailer. Un correo duplicado conserva la cuenta y su contraseña originales.
2. **Verificación y reenvío.** El enlace abre `/verificar-correo` en React. La pantalla confirma mediante `POST`. El servidor activa la cuenta e invalida el token en una única escritura condicionada por el hash y su vencimiento. Si el mensaje falla o vence, el reenvío rota el token pendiente y solo el más reciente sigue vigente. Registro y reenvío dan una respuesta genérica para una entrada válida. Los fallos del correo se registran sin tokens ni credenciales.
3. **Inicio de sesión.** La API compara la contraseña con bcrypt y exige que la cuenta esté verificada. Devuelve un JWT con expiración y el perfil público del usuario. Axios lo envía como `Authorization: Bearer <token>`. El frontend lo mantiene en memoria durante la sesión y lo descarta al cerrar sesión. Al recargar la aplicación o al expirar el token, se vuelve al inicio de sesión.
4. **Acceso operativo.** El middleware valida el JWT y carga el usuario vigente. Las rutas del taller verifican además su inclusión en la lista de correos habilitados, que parte vacía. `GET /auth/me` funciona para cualquier cuenta autenticada y verificada y devuelve `canAccessWorkshop`. El registro acepta únicamente los campos de formulario especificados.

Las rutas de autenticación tendrán límites por IP y, donde corresponda, por correo. Se validarán tipos, longitudes, campos permitidos y `ObjectId` en el servidor. El cliente de API recibirá únicamente campos públicos del usuario. La API responderá con mensajes en español y omitirá hashes, credenciales y trazas internas. En producción, el navegador se comunicará con la API por HTTPS.

## Contrato de la API

Prefijo `/api`. Registro, verificación, reenvío y login son públicos. Perfil exige JWT y cuenta verificada. Los demás recursos exigen además acceso operativo.

- Un recurso se devuelve en `data`. Un listado devuelve `data` y `pagination` con `page`, `limit`, `total` y `totalPages`. Los listados usan `page=1` y `limit=20` por defecto, con máximo de 100 y orden estable por `createdAt` e `id` descendentes.
- Las búsquedas `q` son textuales y se normalizan. El servidor limita su longitud y trata como literales los caracteres especiales. Los filtros de identificadores se validan en el servidor. `from` y `to` filtran por `createdAt` mediante instantes ISO 8601, con inicio inclusivo y fin exclusivo. La UI convierte los días seleccionados a instantes según la zona horaria local.
- `PUT` reemplaza los campos editables del recurso. Los campos obligatorios deben estar presentes y los opcionales omitidos se limpian. Los servicios comprueban los invariantes antes de persistir el cambio.
- Éxitos `200` para consultas y actualizaciones, `201` para altas, `202` para registro y reenvío, y `204` para bajas. Errores con `error.code`, `error.message` y `error.details` cuando hay errores por campo. Se usan `400` para JSON o identificadores malformados, `401` para credenciales o JWT inválidos, `403` para cuenta sin verificar o sin acceso operativo, `404` para recurso inexistente, `409` para conflictos, `422` para datos inválidos, `429` para límites y `500` para fallas inesperadas.

### Autenticación

| Método y ruta | Entrada y respuesta |
| --- | --- |
| `POST /api/auth/register` | `{ name, email, password, confirmPassword }` → solicitud aceptada e instrucciones de verificación. |
| `POST /api/auth/verify-email` | `{ token }` → confirmación de activación. Token vencido o inválido devuelve `422`. |
| `POST /api/auth/resend-verification` | `{ email }` → solicitud de reenvío aceptada. Ruta adicional para recuperar registros pendientes. |
| `POST /api/auth/login` | `{ email, password }` → `data` con `token` y `user`. |
| `GET /api/auth/me` | JWT → `data` con `id`, `name`, `email`, `isVerified`, `canAccessWorkshop` y `createdAt`. |

### Clientes y dispositivos

| Método y ruta | Entrada y respuesta |
| --- | --- |
| `GET /api/customers` | `q` por nombre, teléfono o correo. Listado paginado. |
| `GET /api/customers/:id` | Perfil y `repairCount` de órdenes finalizadas o entregadas. Los listados relacionados se consultan por `customer`. |
| `POST /api/customers`, `PUT /api/customers/:id` | `name`, `phone`, `email`, `address`, `notes` según las reglas del modelo. Devuelven el cliente. |
| `DELETE /api/customers/:id` | Baja condicionada a que el cliente carezca de referencias. |
| `GET /api/devices` | `customer`, `q` por marca, modelo o serie. Listado paginado. |
| `GET /api/devices/:id` | Dispositivo y resumen del titular. El historial de reparaciones se consulta por `device`. |
| `POST /api/devices`, `PUT /api/devices/:id` | `customerId`, `type`, `brand`, `model`, `serialNumber`, `description`. Devuelven el dispositivo. |
| `DELETE /api/devices/:id` | Baja condicionada a que el dispositivo carezca de órdenes. |

### Órdenes de reparación

| Método y ruta | Entrada y respuesta |
| --- | --- |
| `GET /api/repairs` | `orderNumber` exacto, `status`, `customer`, `device`, `from`, `to`. Listado paginado. |
| `GET /api/repairs/:id` | Orden y resúmenes de cliente, dispositivo, categoría y creador. Los repuestos usados se consultan por `repairOrder` en movimientos. |
| `POST /api/repairs` | `customerId`, `deviceId`, `categoryId`, `problemDescription` y, opcionalmente, `diagnosis`, `estimatedCost`, `observations`. Devuelve la orden creada. |
| `PUT /api/repairs/:id` | `categoryId`, `problemDescription`, `diagnosis`, `estimatedCost`, `finalCost`, `observations`. Devuelve la orden actualizada. |
| `PATCH /api/repairs/:id/status` | `{ expectedStatus, status, reason }`. `reason` es obligatorio al cancelar. Devuelve la orden actualizada. |
| `GET /api/repairs/:id/history` | Eventos de estado en orden cronológico con su responsable. |
| `POST /api/repairs/:id/parts` | `{ productId, quantity, reason }` e `Idempotency-Key`. Devuelve el movimiento de salida vinculado. |

### Productos, categorías y movimientos

| Método y ruta | Entrada y respuesta |
| --- | --- |
| `GET /api/products` | `q` por nombre o SKU, `category`, `stock=low`, `stock=out` o `stock=ok`. Listado paginado. |
| `GET /api/products/:id` | Datos, categoría y stock vigente del producto. |
| `POST /api/products`, `PUT /api/products/:id` | `name`, `description`, `sku`, `categoryId`, `purchasePrice`, `salePrice`, `minimumStock`. Devuelven el producto. |
| `DELETE /api/products/:id` | Baja condicionada a que el producto carezca de movimientos. |
| `GET /api/categories` | `q` por nombre. Listado paginado. |
| `GET /api/categories/:id` | Datos de la categoría. |
| `POST /api/categories`, `PUT /api/categories/:id` | `name`, `description`. Devuelven la categoría. |
| `DELETE /api/categories/:id` | Baja condicionada a que la categoría carezca de productos y órdenes. |
| `GET /api/stock-movements` | `product`, `type`, `repairOrder`, `from`, `to`. Listado paginado. |
| `GET /api/stock-movements/:id` | Detalle del movimiento, sus referencias y los valores anterior y posterior. |
| `POST /api/stock-movements` | `{ productId, type, quantity, reason }` e `Idempotency-Key`. Devuelve el movimiento general registrado. |

### Dashboard

`GET /api/dashboard` devuelve `data.metrics`, `data.ordersByStatus`, `data.recentOrders` y `data.recentStockMovements` calculados en MongoDB. Las métricas son total de órdenes, pendientes (`RECEIVED`, `IN_DIAGNOSIS`, `QUOTE_PENDING`), en curso (`IN_REPAIR`), finalizadas (`REPAIR_COMPLETED`, `DELIVERED`), clientes, productos y productos con stock bajo. La distribución contiene los siete estados, incluso cuando su conteo es cero. Cada listado de actividad reciente muestra hasta cinco registros. Los accesos rápidos se definen en React.

## Pantallas e interfaz

| Área | Rutas y vistas |
| --- | --- |
| Autenticación | `/ingresar`, `/registro`, `/verificar-correo`. Reenvío desde el flujo de verificación o inicio de sesión. |
| Inicio y perfil | `/` para dashboard y `/perfil` para consultar los datos de sesión. |
| Clientes y dispositivos | `/clientes`, `/clientes/nuevo`, `/clientes/:id`, `/clientes/:id/editar`. `/dispositivos`, `/dispositivos/:id`, con formularios de dispositivo accesibles desde su listado o perfil de cliente. |
| Órdenes | `/ordenes`, `/ordenes/nueva`, `/ordenes/:id`, `/ordenes/:id/editar`. El detalle centraliza estado, historial y repuestos. |
| Inventario y categorías | `/inventario`, `/inventario/nuevo`, `/inventario/:id`, `/inventario/:id/editar`, `/categorias`. |
| Movimientos | `/movimientos`, `/movimientos/nuevo`. Registro y consulta con filtros por producto, orden, fechas y tipo. |

El layout tendrá sidebar en escritorio, menú adaptable en móviles y barra superior con acceso al perfil y la acción «Cerrar sesión». La paleta usa blanco, rojo, gris claro y gris oscuro, con rojo oscuro para interacciones. El CSS se organiza por componente o módulo. Formularios, estados, validaciones, mensajes y etiquetas se muestran en español. Las tablas, los diálogos y los formularios tendrán estados de carga, vacío, error y éxito, con confirmación para bajas y cancelaciones. Se comprobará la navegación por teclado y el ancho de 320, 375, 768, 1024, 1440 y 2000 px.

## Plan de desarrollo y registro de avances

| Fase | Estado | Trabajo y condición de salida |
| --- | --- | --- |
| 1. Análisis y arquitectura | Completada | Consigna revisada, estructura propuesta, modelos, transiciones, permisos, contrato HTTP y plan definidos. |
| 2. Backend | Pendiente | Crear la base de Express, conexión, modelos e índices. Implementar clientes, dispositivos y categorías. Continuar con órdenes, inventario, movimientos y dashboard. Probar servicios y persistencia en un entorno con transacciones. Las rutas operativas permanecen cerradas hasta integrar la autenticación. |
| 3. Autenticación | Pendiente | Implementar registro, verificación, reenvío, login, JWT y habilitación por correo. Validar el flujo con un buzón de pruebas y verificar las respuestas de acceso de cada tipo de cuenta. |
| 4. Frontend | Pendiente | Construir navegación, componentes y pantallas según el contrato, incluidos formularios, filtros, alertas y diseño adaptable. |
| 5. Integración | Pendiente | Conectar Axios y recorrer el flujo de registro, alta de cliente y dispositivo, ingreso de orden, presupuesto, uso de repuestos, entrega y actualización del dashboard. Verificar manejo de expiración, errores, cancelación y reintentos. |
| 6. Pruebas | Pendiente | Verificar CRUD permitido, relaciones, seguridad, estados y concurrencia, integración y responsive. Registrar resultados observados y corregir los fallos reproducidos. |
| 7. Documentación y despliegue | Pendiente | Completar ambos README y la colección Postman con todos los endpoints y ejemplos. Preparar backend en Render, persistencia en Atlas y frontend en Vercel. Validar variables, CORS, conectividad, correo y acceso directo a rutas internas de React Router. [Vite como SPA en Vercel](https://vercel.com/docs/frameworks/frontend/vite#using-vite-to-make-spas). |

Los casos prioritarios de prueba incluyen dos salidas simultáneas para las últimas unidades, reintentos de un movimiento tras perder la respuesta, un fallo entre actualización de stock y registro del movimiento, consumo concurrente con cancelación, baja simultánea con la creación de una referencia y transiciones desde estados terminales. También se comprobarán la expiración y el uso único de enlaces, un JWT inválido, una cuenta verificada fuera de la lista del taller, filtros combinados, conciliación del dashboard con los datos persistidos y la vista móvil a 320 px.

La publicación queda condicionada a tener una base Atlas dedicada, un origen de frontend definido y un transporte de correo compatible con el entorno de Render elegido. Cualquier contratación o cambio de proveedor se resolverá antes de ejecutar el despliegue.
