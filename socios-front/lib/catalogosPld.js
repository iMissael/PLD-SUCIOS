// Catálogos de la Matriz PLD (denuncias-app, db/changelog/changes/datos/*.csv).
// Los ids deben coincidir con los de la Matriz, que es quien evalúa el crédito.

export const TIPOS_CREDITO = [
  [1, 'CREDINOMINA INTELIGENTE'],
  [2, 'FRANQUIFONDO'],
  [3, 'CREDIPLUS'],
];

export const ORIGENES_RECURSOS = [
  [1, 'Otro'],
  [2, 'Capital de trabajo'],
  [3, 'Pago de pasivos (educativo, auto, hipotecario)'],
  [4, 'Consumo nómina'],
  [5, 'Compra de mercancía'],
];

export const DESTINOS_RECURSOS = [
  [1, 'Otro'],
  [2, 'Capital de trabajo'],
  [3, 'Pago de pasivos (educativo, auto, hipotecario)'],
  [4, 'Consumo nómina'],
];

export const CANALES_PAGO = [
  [1, 'Instituciones bancarias'],
  [2, 'Sucursal'],
  [3, 'Corresponsalías'],
];

// Estatus de un crédito anterior; la Matriz trata "VIGENTE" como crédito activo.
export const ESTATUS_CREDITO_ANTERIOR = ['VIGENTE', 'PAGADO'];

/** "2 · FRANQUIFONDO"; si el id no está en el catálogo, solo el id. */
export function nombreCatalogo(catalogo, id) {
  const encontrado = catalogo.find(([valor]) => valor === Number(id));
  return encontrado ? `${id} · ${encontrado[1]}` : id;
}
