import { randomUUID } from 'crypto';
import { Acreditado } from '../acreditados/entities/acreditado.entity';
import { Empleado } from '../empleados/entities/empleado.entity';
import type { AutorizacionPld, OperacionPld } from './pld-caja.client';

/** Datos del movimiento que no salen del acreditado. */
export interface Movimiento {
  tipoMovimiento: string;
  tipoGarantia?: string;
  importe: number;
  moneda?: string;
  formaPago?: string;
  referenciaCredito?: string;
  acreditadoNumero?: string;
  sucursal?: string;
  fecha?: string;
  folioOperacion?: string;
  /** Datos del credito para las reglas de liquidacion anticipada (28 y 29). */
  importeCapital?: number;
  totalCredito?: number;
  pagadoCredito?: number;
  esLiquidacion?: boolean;
  cuotasPagadas?: number;
  cuotasTotales?: number;
  montoLiquidacion?: number;
  pais?: string;
  /** Quien entrega el dinero, si no es el titular (regla 19, tercero no declarado). */
  pagadorNombre?: string;
  pagadorRfc?: string;
}

export function nuevoFolio(): string {
  return `CAJA-${randomUUID().slice(0, 18).toUpperCase()}`;
}

export function nombreCompleto(a: Acreditado): string {
  return [a.nombre, a.apellidoPaterno, a.apellidoMaterno].filter(Boolean).join(' ').trim();
}

/** El número del acreditado es el segmento central de la referencia SICANET (001-00270-02 → 270). */
export function numeroDeReferencia(codigo: string): string | undefined {
  const partes = codigo.split('-');
  if (partes.length !== 3 || !/^\d+$/.test(partes[1])) return undefined;
  return String(Number(partes[1]));
}

export function operacionPld(acreditado: Acreditado, m: Movimiento): OperacionPld {
  return {
    folioOperacion: m.folioOperacion ?? nuevoFolio(),
    tipoMovimiento: m.tipoMovimiento,
    tipoGarantia: m.tipoGarantia,
    acreditadoReferencia: acreditado.codigo,
    acreditadoNumero: m.acreditadoNumero ?? numeroDeReferencia(acreditado.codigo),
    referenciaCredito: m.referenciaCredito ?? acreditado.creditoSolicitado?.referencia,
    acreditadoNombre: nombreCompleto(acreditado),
    acreditadoRfc: acreditado.rfc ?? undefined,
    tipoPersona: acreditado.tipoPersona,
    importe: m.importe,
    moneda: m.moneda ?? 'MXN',
    formaPago: m.formaPago ?? 'E',
    fecha: m.fecha,
    sucursal: m.sucursal,
    importeCapital: m.importeCapital,
    totalCredito: m.totalCredito,
    pagadoCredito: m.pagadoCredito,
    esLiquidacion: m.esLiquidacion,
    cuotasPagadas: m.cuotasPagadas,
    cuotasTotales: m.cuotasTotales,
    montoLiquidacion: m.montoLiquidacion,
    pais: m.pais,
    pagadorNombre: m.pagadorNombre,
    pagadorRfc: m.pagadorRfc,
  };
}

export function autorizacionPld(
  estatus: AutorizacionPld['estatus'],
  solicitante: Empleado,
  autorizante: Empleado | null,
  fechas: { fechaSolicitud?: string; fechaAutorizacion?: string } = {},
): AutorizacionPld {
  return {
    estatus,
    usuarioSolicitante: solicitante.numeroEmpleado,
    nombreSolicitante: solicitante.nombre,
    usuarioAutorizante: autorizante?.numeroEmpleado,
    nombreAutorizante: autorizante?.nombre,
    fechaSolicitud: sinZona(fechas.fechaSolicitud),
    fechaAutorizacion: sinZona(fechas.fechaAutorizacion),
  };
}

/** La Matriz PLD recibe LocalDateTime (sin zona): 2021-11-12T19:09:00. */
function sinZona(fecha?: string): string | undefined {
  if (!fecha) return undefined;
  return fecha.length === 10 ? `${fecha}T00:00:00` : fecha.replace(/(\.\d+)?(Z|[+-]\d{2}:?\d{2})$/, '');
}
