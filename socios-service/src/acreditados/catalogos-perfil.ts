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

/** Periodicidades que acepta la Matriz, más PAGO UNICO para lo que ocurre una sola vez (el desembolso). */
export const PERIODICIDADES = [
  'PAGO UNICO',
  'DIARIA',
  'SEMANAL',
  'CATORCENAL',
  'QUINCENAL',
  'MENSUAL',
  'BIMESTRAL',
  'TRIMESTRAL',
  'SEMESTRAL',
  'ANUAL',
] as const;

/** E efectivo, T transferencia, * otras. */
export const FORMAS_PAGO = ['E', 'T', '*'] as const;
