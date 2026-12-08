// Catálogos de la Matriz PLD (denuncias-app, db/changelog/changes/datos/*.csv).
// Los ids deben coincidir con los de la Matriz, que es quien evalúa el crédito.

// Los tipos de crédito son los productos de crédito de este servicio (/productos-credito):
// ver lib/productosCredito.js.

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

// Perfil transaccional (socios-service/src/acreditados/catalogos-perfil.ts). Los tipos de operación son también los
// tipos de movimiento de la caja: la Matriz compara cada movimiento con la línea del perfil de su mismo tipo.
export const TIPOS_OPERACION = ['ABONO A CRÉDITO', 'DESEMBOLSO', 'GARANTÍA LÍQUIDA', 'OTROS INGRESOS', 'INVERSIONES'];
export const GARANTIA_LIQUIDA = 'GARANTÍA LÍQUIDA';
export const TIPOS_GARANTIA = ['GARANTIA EXHIBIDA', 'GARANTIA ADICIONAL'];
// Mismo orden y nombres que el catálogo de Sicanet; el valor guardado de DIARIO sigue siendo DIARIA.
export const PERIODICIDADES = [
  ['DIARIA', 'DIARIO'],
  'SEMANAL',
  'CATORCENAL',
  'QUINCENAL',
  'QUINCENAL QYF',
  'MENSUAL',
  'MENSUAL MISMO DIA',
  'MENSUAL FIN DE MES',
  'BIMESTRAL',
  'TRIMESTRAL',
  'CUATRIMESTRE',
  'SEMESTRAL',
  'ANUAL',
  ['PAGO UNICO', 'PAGO ÚNICO'],
  '3 DIAS',
  'MARTES Y VIERNES',
  'VIERNES',
];
// Opciones de los datos generales del perfil. Son texto libre para PLD: con OTRO se escribe cualquier otro valor.
export const TIPOS_CREDITO = ['CRÉDITO SIMPLE', 'CRÉDITO PERSONAL', 'ARRENDAMIENTO', 'CRÉDITO REVOLVENTE'];
export const ACTIVIDADES_ECONOMICAS = [
  'COMERCIO AL POR MENOR DE ABARROTES',
  'EMPLEADO ASALARIADO',
  'TRANSPORTE DE CARGA',
];
export const DESTINOS_RECURSOS_PERFIL = ['CAPITAL DE TRABAJO', 'COMPRA DE MAQUINARIA', 'PAGO DE PASIVOS', 'CONSUMO PERSONAL'];
export const FORMAS_PAGO = [
  ['E', 'Efectivo'],
  ['T', 'Transferencia'],
  ['*', 'Otras'],
];
