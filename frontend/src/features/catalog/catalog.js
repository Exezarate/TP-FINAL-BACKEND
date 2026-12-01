export const catalogs = {
  customers: {
    path: '/clientes', newPath: 'nuevo', label: 'Clientes', singular: 'cliente',
    newTitle: 'Nuevo cliente', searchLabel: 'Buscar por nombre, teléfono o correo',
    description: 'Administrá los clientes y consultá sus dispositivos y reparaciones.',
    fields: [
      ['name', 'Nombre completo', { required: true, maxLength: 200, autoComplete: 'name' }],
      ['phone', 'Teléfono', { type: 'tel', maxLength: 50, autoComplete: 'tel' }],
      ['email', 'Correo electrónico', { type: 'email', maxLength: 254, autoComplete: 'email' }],
      ['address', 'Dirección', { maxLength: 500, autoComplete: 'street-address' }],
      ['notes', 'Notas', { as: 'textarea', maxLength: 3000, className: 'wide' }],
    ],
  },
  devices: {
    path: '/dispositivos', newPath: 'nuevo', label: 'Dispositivos', singular: 'dispositivo',
    newTitle: 'Nuevo dispositivo', searchLabel: 'Buscar por marca, modelo o serie',
    description: 'Consultá los equipos registrados y su historial de servicio.',
    fields: [
      ['customerId', 'Cliente', { resource: '/customers', required: true }],
      ['type', 'Tipo de dispositivo', { required: true, maxLength: 100, placeholder: 'Celular, notebook…' }],
      ['brand', 'Marca', { required: true, maxLength: 200 }],
      ['model', 'Modelo', { required: true, maxLength: 200 }],
      ['serialNumber', 'Número de serie', { maxLength: 100 }],
      ['description', 'Descripción', { as: 'textarea', maxLength: 3000, className: 'wide' }],
    ],
  },
  products: {
    path: '/inventario', newPath: 'nuevo', label: 'Inventario', singular: 'producto',
    newTitle: 'Nuevo producto', searchLabel: 'Buscar por nombre o SKU',
    description: 'Consultá los repuestos, su stock y los niveles mínimos.',
    fields: [
      ['name', 'Nombre del producto', { required: true, maxLength: 200 }],
      ['sku', 'SKU', { required: true, maxLength: 100 }],
      ['categoryId', 'Categoría', { resource: '/categories', required: true }],
      ['minimumStock', 'Stock mínimo', { type: 'number', min: 0, max: Number.MAX_SAFE_INTEGER, step: 1, required: true }],
      ['purchasePrice', 'Precio de compra', { inputMode: 'decimal', pattern: '[0-9]{1,12}([.,][0-9]{1,2})?', required: true }],
      ['salePrice', 'Precio de venta', { inputMode: 'decimal', pattern: '[0-9]{1,12}([.,][0-9]{1,2})?', required: true }],
      ['description', 'Descripción', { as: 'textarea', maxLength: 3000, className: 'wide' }],
    ],
  },
  categories: {
    path: '/categorias', newPath: 'nueva', label: 'Categorías', singular: 'categoría',
    newTitle: 'Nueva categoría', searchLabel: 'Buscar por nombre',
    description: 'Organizá los productos y las órdenes de reparación.',
    fields: [
      ['name', 'Nombre de la categoría', { required: true, maxLength: 200 }],
      ['description', 'Descripción', { as: 'textarea', maxLength: 3000, className: 'wide' }],
    ],
  },
};

export function catalogTitle(resource, item) {
  return resource === 'devices' ? `${item.brand} ${item.model}` : item.name;
}
