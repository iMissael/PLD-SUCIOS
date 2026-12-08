/**
 * Tipos de operación del perfil transaccional; son también los tipos de movimiento de la caja. La Matriz PLD compara
 * cada movimiento con la línea del perfil de su mismo tipo (sin importar acentos ni mayúsculas).
 */
export const TIPOS_OPERACION = [
  'ABONO A CRÉDITO',
  'DESEMBOLSO',
  'GARANTÍA LÍQUIDA',
  'OTROS INGRESOS',
  'INVERSIONES',
] as const;

export const GARANTIA_LIQUIDA = 'GARANTÍA LÍQUIDA';

/** Solo la garantía líquida lleva tipo de garantía. */
export const TIPOS_GARANTIA = ['GARANTIA EXHIBIDA', 'GARANTIA ADICIONAL'] as const;

/**
 * Periodicidades del catálogo de Sicanet, en su mismo orden. DIARIA es la que Sicanet muestra como DIARIO.
 * PAGO UNICO es para lo que ocurre una sola vez (el desembolso).
 */
export const PERIODICIDADES = [
  'DIARIA',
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
  'PAGO UNICO',
  '3 DIAS',
  'MARTES Y VIERNES',
  'VIERNES',
] as const;

/** E efectivo, T transferencia, * otras. */
export const FORMAS_PAGO = ['E', 'T', '*'] as const;
