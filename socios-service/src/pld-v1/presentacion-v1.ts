import { Acreditado, TipoPersona } from '../acreditados/entities/acreditado.entity';
import { Empleado } from '../empleados/entities/empleado.entity';
import { ProductoCredito } from '../productos-credito/entities/producto-credito.entity';
import { TAMANIO_MAXIMO, TAMANIO_POR_OMISION } from './pld-v1.config';

/**
 * Traducción de las entidades del microservicio a los cuerpos del contrato v1 (snake_case), tal como los lee
 * `SicanetPldDtos` en PLD. Los campos que el microservicio no tiene van en null.
 */

export interface PaginaV1<T> {
  contenido: T[];
  pagina: number;
  tamanio: number;
  total: number;
}

/** `page` empieza en 1; `size` se recorta a TAMANIO_MAXIMO. */
export function paginacion(page?: string, size?: string): { pagina: number; tamanio: number } {
  const pagina = Math.max(1, Math.trunc(Number(page)) || 1);
  const pedido = Math.trunc(Number(size)) || TAMANIO_POR_OMISION;
  const tamanio = Math.min(TAMANIO_MAXIMO, Math.max(1, pedido));
  return { pagina, tamanio };
}

/** Física = 1, moral = 2, física con actividad empresarial = 3 (PLD trata 2 y 4 como morales). */
const TIPO_PERSONA_ID: Record<TipoPersona, number> = {
  [TipoPersona.FISICA]: 1,
  [TipoPersona.MORAL]: 2,
  [TipoPersona.FISICA_ACTIVIDAD_EMPRESARIAL]: 3,
};

function numeroONull(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function textoONull(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor).trim();
  return texto === '' ? null : texto;
}

export function acreditadoResumen(a: Acreditado) {
  return {
    referencia: a.codigo,
    tipo_persona_id: TIPO_PERSONA_ID[a.tipoPersona] ?? null,
    nombre: a.nombre,
    apellido_p: a.apellidoPaterno ?? null,
    apellido_m: a.apellidoMaterno ?? null,
    rfc: a.rfc ?? null,
    curp: a.curp ?? null,
    sucursal_id: null,
    estatus: a.estatus,
  };
}

export function acreditadoDetalle(a: Acreditado, incluir: Set<string>) {
  const d = a.domicilio ?? {};
  const detalle: Record<string, unknown> = {
    ...acreditadoResumen(a),
    fecha_nacimiento: a.fechaNacimiento ?? null,
    fecha_alta: a.fechaAlta ?? null,
    nacionalidad_id: numeroONull(a.nacionalidad),
    actividad_economica_id: numeroONull(a.actividadEconomica),
    antiguedad_giro_anios: a.experienciaActividad ?? a.tiempoConstitucion ?? null,
    pep_nacional_id: a.esPep ? 1 : 2,
    domicilio: {
      localidad_id: d.localidadId ?? null,
      direccion: {
        calle: d.calle ?? null,
        tipo_calle: null,
        no_exterior: d.numeroExterior ?? null,
        no_interior: d.numeroInterior ?? null,
        codigo_postal: d.codigoPostal ?? null,
        asentamiento: d.colonia ? { tipo: 'COLONIA', nombre: d.colonia } : null,
      },
      municipio: d.municipio ?? null,
      entidad: d.entidad ?? null,
      pais: d.pais ?? null,
    },
  };
  if (incluir.has('creditos')) detalle.creditos = creditos(a);
  if (incluir.has('perfil')) detalle.perfil_transaccional = perfilTransaccional(a);
  return detalle;
}

/** El crédito solicitado y el historial, en la forma `Credito` del contrato. */
function creditos(a: Acreditado) {
  const moneda = textoONull(a.perfilTransaccional?.moneda)?.toUpperCase() ?? 'MXN';
  const lista: Record<string, unknown>[] = [];
  const s = a.creditoSolicitado;
  if (s?.referencia) {
    lista.push({
      referencia: s.referencia,
      tipo: numeroONull(s.tipoCreditoId),
      monto: numeroONull(s.monto),
      moneda,
      fecha_otorgamiento: null,
      estatus: 'SOLICITADO',
      origen_recursos: numeroONull(s.origenRecursosId),
      destino_recursos: numeroONull(s.destinoRecursosId),
      tipo_pago_id: null,
      canal_pago_id: numeroONull(s.canalPagoId),
    });
  }
  for (const h of a.historialCrediticio ?? []) {
    if (!h?.referencia) continue;
    lista.push({
      referencia: h.referencia,
      tipo: numeroONull(h.tipoCreditoId),
      monto: numeroONull(h.monto),
      moneda,
      fecha_otorgamiento: h.fechaOtorgamiento ?? null,
      estatus: h.estatus ?? null,
      origen_recursos: null,
      destino_recursos: null,
      tipo_pago_id: null,
      canal_pago_id: null,
    });
  }
  return lista;
}

/** El perfil guardado (jsonb en camelCase) con las llaves en snake_case; null si no hay. */
function perfilTransaccional(a: Acreditado) {
  const p = a.perfilTransaccional;
  if (!p || typeof p !== 'object') return null;
  return aSnakeCase(p);
}

function aSnakeCase(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(aSnakeCase);
  if (valor === null || typeof valor !== 'object') return valor;
  return Object.fromEntries(
    Object.entries(valor as Record<string, unknown>).map(([llave, v]) => [
      llave.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`),
      aSnakeCase(v),
    ]),
  );
}

export function empleadoV1(e: Empleado) {
  return {
    id: e.id,
    nombre: e.nombre,
    apellido_p: null,
    apellido_m: null,
    rfc: e.rfc ?? null,
    curp: e.curp ?? null,
    puesto: e.puesto ?? null,
    area: e.area ?? null,
    sucursal_id: e.sucursal ?? null,
    estatus: e.activo ? 'ACTIVO' : 'INACTIVO',
  };
}

export function productoCreditoV1(p: ProductoCredito) {
  return {
    id: p.id,
    descripcion: p.descripcion,
    tasa_interes_normal_minima: p.tasaInteresNormalMinima ?? null,
    tasa_interes_normal_maxima: p.tasaInteresNormalMaxima ?? null,
    tasa_interes_moratorio_minima: p.tasaInteresMoratorioMinima ?? null,
    tasa_interes_moratorio_maxima: p.tasaInteresMoratorioMaxima ?? null,
    estatus: p.activo ? 'ACTIVO' : 'INACTIVO',
  };
}
